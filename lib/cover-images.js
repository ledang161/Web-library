const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const sharp = require("sharp");
const PREFIX = "/media/covers/";
const NAME = /^[a-f0-9-]{36}\.webp$/;
// Open Library explicitly requests direct image links, not mirrored cover files.
const isLinkedCover = (url) =>
  /^https:\/\/covers\.openlibrary\.org\/b\/id\/[1-9]\d*-L\.jpg\?default=false$/.test(
    url || "",
  );
const directory = () =>
  path.resolve(
    process.env.COVER_STORAGE_DIR ||
      path.join(__dirname, "../.uniborrow-data/covers"),
  );
const fail = (status, message) => Object.assign(new Error(message), { status });
function filename(url) {
  if (!url?.startsWith(PREFIX) || !NAME.test(url.slice(PREFIX.length)))
    throw fail(400, "Đường dẫn ảnh bìa không hợp lệ.");
  return url.slice(PREFIX.length);
}
async function normalize(buffer, mime) {
  if (!Buffer.isBuffer(buffer) || !buffer.length)
    throw fail(400, "Chưa có nội dung ảnh.");
  if (buffer.length > 5 * 1024 * 1024) throw fail(413, "Ảnh bìa tối đa 5 MB.");
  const formats = {
    "image/jpeg": "jpeg",
    "image/png": "png",
    "image/webp": "webp",
  };
  if (!formats[mime]) throw fail(415, "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.");
  // Reject disguised SVG/HTML before the image decoder can inspect those formats.
  const signature = buffer.subarray(0, 12);
  const matches =
    mime === "image/png"
      ? signature.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
      : mime === "image/jpeg"
        ? signature.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))
        : signature.subarray(0, 4).toString() === "RIFF" &&
          signature.subarray(8, 12).toString() === "WEBP";
  if (!matches)
    throw fail(400, "Nội dung file không khớp định dạng ảnh đã khai báo.");
  try {
    const image = sharp(buffer, {
      limitInputPixels: 24000000,
      failOn: "warning",
    });
    const meta = await image.metadata();
    if (meta.format !== formats[mime] || (meta.pages || 1) !== 1)
      throw Error("Invalid format");
    return await image
      .rotate()
      .resize({
        width: 900,
        height: 1350,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw fail(400, "Nội dung ảnh không hợp lệ, quá lớn hoặc là ảnh động.");
  }
}
async function save(buffer, mime) {
  const data = await normalize(buffer, mime);
  await fs.mkdir(directory(), { recursive: true });
  const name = randomUUID() + ".webp";
  await fs.writeFile(path.join(directory(), name), data, { flag: "wx" });
  return PREFIX + name;
}
async function remove(url) {
  if (!url || isLinkedCover(url)) return;
  try {
    await fs.unlink(path.join(directory(), filename(url)));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
}
async function exportAssets(urls) {
  const result = [];
  for (const url of new Set(urls.filter(Boolean))) {
    if (isLinkedCover(url)) continue; // The URL is preserved in document metadata.
    const name = filename(url),
      data = await fs.readFile(path.join(directory(), name));
    await normalize(data, "image/webp");
    result.push({
      name,
      sha256: createHash("sha256").update(data).digest("hex"),
      data: data.toString("base64"),
    });
  }
  return result;
}
async function importAssets(assets = []) {
  if (!Array.isArray(assets)) throw Error("Danh sách ảnh backup không hợp lệ.");
  for (const asset of assets) {
    if (
      !NAME.test(asset.name) ||
      typeof asset.data !== "string" ||
      asset.data.length > 8 * 1024 * 1024
    )
      throw Error("Ảnh backup không hợp lệ.");
    const data = Buffer.from(asset.data, "base64");
    if (createHash("sha256").update(data).digest("hex") !== asset.sha256)
      throw Error("Hash ảnh backup không khớp.");
    await normalize(data, "image/webp");
    await fs.mkdir(directory(), { recursive: true });
    const target = path.join(directory(), asset.name);
    try {
      await fs.writeFile(target, data, { flag: "wx" });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      const existing = await fs.readFile(target);
      if (createHash("sha256").update(existing).digest("hex") !== asset.sha256)
        throw Error("Không ghi đè ảnh khác đã tồn tại.");
    }
  }
}
module.exports = {
  isLinkedCover,
  directory,
  normalize,
  save,
  remove,
  exportAssets,
  importAssets,
};
