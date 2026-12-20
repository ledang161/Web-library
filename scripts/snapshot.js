const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { config } = require("./migrate");
const mysql = require("mysql2/promise");
async function allowedTables() {
  return (await fs.readFile(path.join(__dirname, "../db/schema.sql"), "utf8"))
    .match(/CREATE TABLE IF NOT EXISTS \w+/g)
    .map((s) => s.split(" ").at(-1));
}
const digest = (x) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
async function insertSnapshot(c, snapshot) {
  for (const table of snapshot.tables) {
    await c.query(table.ddl);
    for (const original of table.rows) {
      const row = Object.fromEntries(
        Object.entries(original)
          .filter(([k]) => !table.generated.includes(k))
          .map(([k, v]) => [
            k,
            v !== null && typeof v === "object" ? JSON.stringify(v) : v,
          ]),
      );
      await c.query("INSERT INTO ?? SET ?", [table.name, row]);
    }
    const [rows] = await c.query("SELECT * FROM ?? ORDER BY 1", [table.name]);
    if (digest(rows) !== digest(table.rows))
      throw Error("Dữ liệu phục hồi không khớp: " + table.name);
  }
}
async function snapshotDatabase() {
  const c = await mysql.createConnection(config());
  try {
    const allowed = await allowedTables();
    const [tables] = await c.query("SHOW FULL TABLES");
    const names = tables.map((t) => Object.values(t)[0]);
    if (names.some((n) => !allowed.includes(n)))
      throw Error("Schema ngoài danh sách thư viện; cần fullSQL backup riêng.");
    await c.beginTransaction();
    // Lock the same checkpoint as circulation/cover writes before the first snapshot read.
    await c.query(
      "SELECT version FROM schema_migrations WHERE version='002_library_physical' FOR UPDATE",
    );
    const snapshot = {
      database: process.env.DB_NAME,
      createdAt: new Date().toISOString(),
      tables: [],
    };
    for (const name of allowed.filter((n) => names.includes(n))) {
      const [[d]] = await c.query("SHOW CREATE TABLE ??", [name]);
      const [rows] = await c.query("SELECT * FROM ?? ORDER BY 1", [name]);
      const [generated] = await c.query(
        "SELECT COLUMN_NAME name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND (EXTRA LIKE '%STORED GENERATED%' OR EXTRA LIKE '%VIRTUAL GENERATED%')",
        [name],
      );
      snapshot.tables.push({
        name,
        ddl: d["Create Table"],
        rows,
        generated: generated.map((x) => x.name),
      });
    }
    snapshot.assets = await require("../lib/cover-images").exportAssets(
      snapshot.tables
        .find((t) => t.name === "documents")
        ?.rows.map((d) => d.cover_image_path) || [],
    );
    await c.commit();
    return snapshot;
  } finally {
    await c.end();
  }
}
module.exports = { allowedTables, digest, insertSnapshot, snapshotDatabase };
