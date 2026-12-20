// Optional source collection. Seed itself is entirely offline and uses the reviewed JSON.
const fs = require("node:fs/promises"),
  path = require("node:path"),
  { createHash } = require("node:crypto");
const root = path.join(__dirname, "..");
const cache = path.join(root, ".uniborrow-data", "source-cache");
let last = 0;
async function get(url) {
  const file = path.join(
    cache,
    createHash("sha256").update(url).digest("hex") + ".json",
  );
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  await new Promise((r) =>
    setTimeout(r, Math.max(0, 1100 - (Date.now() - last))),
  );
  last = Date.now();
  const r = await fetch(url, {
    headers: {
      "User-Agent":
        "UniBorrow-EducationalCatalog/1.0 (https://github.com/ledang161/Web-library)",
    },
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw Error("Source HTTP " + r.status + ": " + url);
  const json = await r.json();
  await fs.writeFile(file, JSON.stringify(json));
  return json;
}
const fold = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").toLowerCase();
function isbnValid(s) {
  if (!/^\d{13}$/.test(s)) return false;
  return (
    [...s].reduce((n, x, i) => n + Number(x) * (i % 2 ? 3 : 1), 0) % 10 === 0
  );
}
async function main() {
  await fs.mkdir(cache, { recursive: true });
  const groups = JSON.parse(
    (
      await fs.readFile(path.join(root, "seeds/selection.json"), "utf8")
    ).replace(/^\uFEFF/, ""),
  );
  const docs = [],
    used = new Set(),
    workUsed = new Set();
  async function add(result, group, language, phrase) {
    const keys = [
      ...new Set(
        [result.cover_edition_key, ...(result.edition_key || [])].filter(
          Boolean,
        ),
      ),
    ];
    for (const key of keys.slice(0, 5)) {
      if (used.has(key)) continue;
      const e = await get("https://openlibrary.org/books/" + key + ".json");
      const normalized = (s) =>
        fold(s)
          .replace(/[^a-z0-9 ]/g, " ")
          .replace(/\s+/g, " ")
          .trim();
      const full = normalized((e.title || "") + " " + (e.subtitle || "")),
        wanted = normalized(phrase);
      const match =
        language === "eng"
          ? full.startsWith(wanted) ||
            (normalized(e.title || "").length > 10 &&
              wanted.startsWith(normalized(e.title || "")))
          : full.includes(wanted);
      if (!match) continue;
      if (
        /12 b|standalone card|army conventional|giai phau mot cuoc chien tranh|hanh nghe luat su|dai bieu nhan dan/i.test(
          fold(e.title + " " + (e.subtitle || "")),
        )
      )
        continue;
      if (
        language === "vie" &&
        !/[\u0300-\u036f]/.test(e.title.normalize("NFD"))
      )
        continue;
      if (
        language === "vie" &&
        group.name !== "Văn học và Kiến thức phổ thông" &&
        !/^(giao trinh|co so |ky thuat |lap trinh |tri tue nhan tao|giai tich|dai so|vat ly|xac suat|kinh te|quan tri|sinh ly|duoc ly|giai phau|y hoc|tieng anh|ngu phap|tieng nhat|ky nang|dac nhan tam|tu duy)/.test(
          fold(e.title),
        )
      )
        continue;
      if (/txu |ttong|hvop/i.test(e.title || "")) continue;
      if (
        e.languages?.length &&
        !e.languages.some((l) => l.key === "/languages/" + language)
      )
        continue;
      if (
        language === "vie" &&
        /sach trang|nien giam|bao cao|hoi thao|quy dinh|luat cong nghe|nua the ky/i.test(
          fold(e.title || ""),
        )
      )
        continue;
      if (
        !e.title ||
        e.title.length > 300 ||
        !e.publishers?.length ||
        !e.publish_date
      )
        continue;
      const work = e.authors?.length
        ? null
        : await get("https://openlibrary.org" + result.key + ".json");
      const authorRefs = e.authors?.length
        ? e.authors
        : (work?.authors || []).map((a) => a.author).filter(Boolean);
      if (!authorRefs.length) continue;
      const authors = [];
      for (const a of authorRefs) {
        const record = await get("https://openlibrary.org" + a.key + ".json");
        if (record.name) authors.push(record.name);
      }
      if (!authors.length || authors.join("; ").length > 300) continue;
      const title =
        e.title +
        (e.subtitle && (e.title + ": " + e.subtitle).length <= 300
          ? ": " + e.subtitle
          : "");
      const titleKey = fold(e.title);
      if (
        docs.some(
          (d) =>
            fold(d.title) === titleKey &&
            d.language === (language === "vie" ? "Tiếng Việt" : "English"),
        )
      )
        continue;
      // The search record may aggregate translations: only retain the selected edition's own metadata.
      const years = e.publish_date.match(/\b(?:1[5-9]|20)\d{2}\b/g),
        year = years ? Number(years.at(-1)) : null;
      const isbn = (e.isbn_13 || []).find(isbnValid) || "";
      const isText =
        /giao trinh|textbook|fundamentals|introduction|principles|calculus|physics|grammar|mechanics|engineering|circuits/i.test(
          fold(e.title),
        );
      const category =
        group.name === "Kỹ năng mềm" ||
        group.name === "Văn học và Kiến thức phổ thông"
          ? "general"
          : /dictionary|tu dien/i.test(fold(e.title))
            ? "reference_only"
            : isText
              ? "textbook"
              : "specialist";
      const edition = e.edition_name || "";
      const source = "https://openlibrary.org/books/" + key;
      const cover =
        (e.covers || []).find((n) => Number.isInteger(n) && n > 0) || null;
      docs.push({
        code: "UB-CAT-" + String(docs.length + 1).padStart(3, "0"),
        title,
        author: authors.join("; "),
        category,
        isbn,
        publisher: e.publishers.join("; ").slice(0, 200),
        publication_year: year,
        language: language === "vie" ? "Tiếng Việt" : "English",
        format: "Sách",
        keywords: group.name,
        course_code: "",
        description: `Tài liệu thuộc nhóm ${group.name.toLowerCase()}. Thông tin thư mục được đối chiếu theo ấn bản Open Library; nội dung chi tiết cần tham khảo sách gốc.\n${edition ? "Ấn bản theo nguồn: " + edition + ".\n" : ""}Nguồn thư mục: ${source}\nKho bản/vị trí UniBorrow là mô phỏng phục vụ đồ án, không phải tồn kho Thư viện Phenikaa.`,
        source_url: source,
        source_edition: key,
        source_work: result.key,
        edition,
        source_publish_date: e.publish_date,
        source_cover_id: cover,
        cover_image_path: cover
          ? "https://covers.openlibrary.org/b/id/" +
            cover +
            "-L.jpg?default=false"
          : "",
        cover_image_kind: cover ? "official" : "illustration",
        cover_image_source: cover
          ? "Open Library Covers · " + source
          : "Minh họa danh mục UniBorrow",
        cover_image_alt: cover
          ? "Bìa ấn bản " + e.title
          : "Ảnh minh họa danh mục " + group.name,
      });
      used.add(key);
      workUsed.add(result.key);
      console.log(
        docs.length,
        group.name,
        language,
        e.title,
        cover ? "cover" : "fallback",
      );
      await fs.writeFile(
        path.join(cache, "collected-documents.json"),
        JSON.stringify(docs, null, 2) + "\n",
      );
      return true;
    }
    return false;
  }
  for (const group of groups) {
    let n = 0,
      vi = 0;
    const viTarget = Math.round(group.count * 0.6);
    for (const phrase of group.vi) {
      if (vi >= viTarget) break;
      const q = 'language:vie title:"' + phrase + '"';
      const search = await get(
        "https://openlibrary.org/search.json?" +
          new URLSearchParams({
            q,
            limit: "15",
            fields: "key,title,edition_key,author_name,cover_edition_key",
          }),
      );
      for (const d of search.docs || []) {
        if (vi >= viTarget) break;
        if (workUsed.has(d.key)) continue;
        if (await add(d, group, "vie", phrase)) {
          n++;
          vi++;
        }
      }
    }
    for (const phrase of group.en) {
      if (n >= group.count) break;
      const q = 'language:eng title:"' + phrase + '"';
      const search = await get(
        "https://openlibrary.org/search.json?" +
          new URLSearchParams({
            q,
            limit: "4",
            fields: "key,title,edition_key,author_name,cover_edition_key",
            sort: "editions",
          }),
      );
      for (const d of search.docs || []) {
        if (workUsed.has(d.key)) continue;
        if (await add(d, group, "eng", phrase)) {
          n++;
          break;
        }
      }
    }
    if (n !== group.count)
      throw Error(
        "Insufficient validated editions in " + group.name + ": " + n,
      );
  }
  console.log("DONE", docs.length);
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
module.exports = { isbnValid };
