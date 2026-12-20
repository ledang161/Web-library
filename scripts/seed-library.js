const fs = require("node:fs/promises");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { config } = require("./migrate");
const { isLinkedCover } = require("../lib/cover-images");
const { isbnValid } = require("./collect-library-metadata");
const fields = [
  "code",
  "title",
  "author",
  "category",
  "isbn",
  "publisher",
  "publication_year",
  "language",
  "format",
  "keywords",
  "course_code",
  "description",
  "cover_image_path",
  "cover_image_source",
  "cover_image_alt",
  "cover_image_kind",
];
async function loadDataset() {
  const documents = JSON.parse(
    await fs.readFile(path.join(__dirname, "../seeds/documents.json"), "utf8"),
  );
  const copies = JSON.parse(
    await fs.readFile(
      path.join(__dirname, "../seeds/document-copies.json"),
      "utf8",
    ),
  );
  return { documents, copies };
}
function validateDataset({ documents, copies }) {
  if (
    !Array.isArray(documents) ||
    documents.length < 100 ||
    !Array.isArray(copies) ||
    copies.length < 350 ||
    copies.length > 500
  )
    throw Error("Bộ seed cần ít nhất 100 đầu tài liệu và 350–500 bản.");
  const codes = new Set(),
    accessions = new Set(),
    editions = new Set(),
    isbnSet = new Set();
  for (const d of documents) {
    for (const [key, max] of Object.entries({
      code: 100,
      title: 300,
      author: 300,
      isbn: 30,
      publisher: 200,
      language: 100,
      format: 100,
      keywords: 1000,
      course_code: 100,
      description: 10000,
      cover_image_path: 255,
      cover_image_source: 500,
      cover_image_alt: 500,
    }))
      if (typeof d[key] !== "string" || d[key].length > max)
        throw Error("Trường seed không hợp lệ: " + key);
    if (
      !d.code ||
      !d.title ||
      !d.author ||
      codes.has(d.code) ||
      editions.has(d.source_edition)
    )
      throw Error("Trùng mã/ấn bản hoặc thiếu thư mục.");
    if (
      !/^https:\/\/openlibrary\.org\/books\/OL\d+M$/.test(d.source_url) ||
      !d.source_url.endsWith("/" + d.source_edition)
    )
      throw Error("Thiếu nguồn ấn bản.");
    if (d.isbn && (!isbnValid(d.isbn) || isbnSet.has(d.isbn)))
      throw Error("ISBN không hợp lệ hoặc trùng.");
    if (
      d.publication_year !== null &&
      (!Number.isInteger(d.publication_year) ||
        d.publication_year < 1000 ||
        d.publication_year > 9999)
    )
      throw Error("Năm xuất bản không hợp lệ.");
    if (
      !["textbook", "specialist", "general", "reference_only"].includes(
        d.category,
      )
    )
      throw Error("Nhóm chính sách không hợp lệ.");
    if (
      d.cover_image_path &&
      (!isLinkedCover(d.cover_image_path) ||
        d.cover_image_kind !== "official" ||
        !d.source_cover_id ||
        !d.cover_image_path.includes("/" + d.source_cover_id + "-L.jpg"))
    )
      throw Error("Bìa không khớp nguồn ấn bản.");
    codes.add(d.code);
    editions.add(d.source_edition);
    if (d.isbn) isbnSet.add(d.isbn);
  }
  const copyCounts = new Map();
  for (const cp of copies) {
    if (
      !codes.has(cp.document_code) ||
      typeof cp.accession !== "string" ||
      !cp.accession ||
      cp.accession.length > 100 ||
      accessions.has(cp.accession) ||
      typeof cp.location !== "string" ||
      !cp.location ||
      cp.location.length > 200 ||
      cp.status !== "available"
    )
      throw Error("Bản seed hoặc vị trí không hợp lệ.");
    accessions.add(cp.accession);
    copyCounts.set(
      cp.document_code,
      (copyCounts.get(cp.document_code) || 0) + 1,
    );
  }
  if (documents.some((d) => !copyCounts.has(d.code)))
    throw Error("Đầu tài liệu chưa có bản.");
}
async function seedLibrary(c, dataset) {
  validateDataset(dataset);
  const result = {
    insertedDocuments: 0,
    insertedCopies: 0,
    skippedDocuments: 0,
  };
  await c.beginTransaction();
  try {
    const [checkpoint] = await c.query(
      "SELECT version FROM schema_migrations WHERE version='002_library_physical' FOR UPDATE",
    );
    if (!checkpoint.length)
      throw Error("Hãy chạy migration thư viện trước khi seed.");
    for (const d of dataset.documents) {
      const [existing] = await c.query(
        "SELECT id FROM documents WHERE code=? OR (isbn<>'' AND isbn=?) OR (title=? AND author=? AND publisher=? AND publication_year<=>?) LIMIT 1",
        [d.code, d.isbn, d.title, d.author, d.publisher, d.publication_year],
      );
      // Existing records, even edited or missing copies, are exclusively managed by staff.
      if (existing.length) {
        result.skippedDocuments++;
        continue;
      }
      const row = Object.fromEntries(fields.map((k) => [k, d[k]]));
      const [insert] = await c.query("INSERT INTO documents SET ?", [row]);
      result.insertedDocuments++;
      for (const cp of dataset.copies.filter(
        (cp) => cp.document_code === d.code,
      )) {
        await c.query(
          "INSERT INTO document_copies(document_id,accession,location,status) VALUES(?,?,?,?)",
          [insert.insertId, cp.accession, cp.location, cp.status],
        );
        result.insertedCopies++;
      }
    }
    await c.commit();
    return result;
  } catch (e) {
    await c.rollback();
    throw e;
  }
}
async function main() {
  const dataset = await loadDataset();
  validateDataset(dataset);
  if (process.argv.includes("--check")) {
    console.log(
      JSON.stringify({
        valid: true,
        documents: dataset.documents.length,
        copies: dataset.copies.length,
      }),
    );
    return;
  }
  const c = await mysql.createConnection(config());
  try {
    console.log(JSON.stringify(await seedLibrary(c, dataset)));
  } finally {
    await c.end();
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.code || e.message);
    process.exitCode = 1;
  });
module.exports = { seedLibrary, loadDataset, validateDataset };
