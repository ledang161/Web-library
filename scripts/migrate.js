const fs = require("node:fs/promises");
const path = require("node:path");
require("dotenv").config({ quiet: true });
const mysql = require("mysql2/promise");
function config(database = process.env.DB_NAME) {
  return {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database,
    dateStrings: true,
  };
}
async function runSql(pool, file) {
  const sql = await fs.readFile(path.join(__dirname, "..", "db", file), "utf8");
  for (const s of sql
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean))
    await pool.query(s);
}
async function applyManagedStudents(pool) {
  await runSql(pool, "migrations/004_managed_students.sql");
  await pool.query("INSERT IGNORE INTO schema_migrations(version) VALUES('004_managed_students')");
}
async function migrate(pool, options = {}) {
  const [old] = await pool.query(
    "SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('equipment','borrow_requests','borrow_details')",
  );
  if (old.length) {
    if (!options.approvedInventory)
      throw Error(
        "Database cũ cần backup đã kiểm chứng và inventory đã được xác nhận. Không tự xóa.",
      );
    const approved = options.approvedInventory;
    for (const table of ["equipment", "borrow_requests", "borrow_details"]) {
      if (!old.some((t) => t.name === table)) continue;
      const [rows] = await pool.query("SELECT * FROM ?? ORDER BY id", [table]);
      const expected = approved[table];
      if (!expected || JSON.stringify(rows) !== JSON.stringify(expected))
        throw Error("Dữ liệu khác tập xóa được duyệt: " + table);
    }
    // MySQL DDL commits independently. Drop children first; checkpoints allow safe resume.
    for (const table of ["borrow_details", "borrow_requests", "equipment"])
      if (old.some((t) => t.name === table))
        await pool.query("DROP TABLE ??", [table]);
  }
  await runSql(pool, "schema.sql");
  await applyManagedStudents(pool);
  // Additive, resumable upgrade for an existing library. No circulation data is changed.
  const [coverColumns] = await pool.query(
    "SELECT COLUMN_NAME name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='documents'",
  );
  for (const [name, definition] of Object.entries({
    cover_image_path: "VARCHAR(255) NOT NULL DEFAULT ''",
    cover_image_source: "VARCHAR(500) NOT NULL DEFAULT ''",
    cover_image_alt: "VARCHAR(500) NOT NULL DEFAULT ''",
    cover_image_kind:
      "ENUM('official','illustration') NOT NULL DEFAULT 'illustration'",
  }))
    if (!coverColumns.some((c) => c.name === name))
      await pool.query(
        `ALTER TABLE documents ADD COLUMN ${name} ${definition}`,
      );
  const [roles] = await pool.query(
    "SELECT COLUMN_TYPE t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='role'",
  );
  if (roles[0].t.includes("'student'")) {
    await pool.query(
      "ALTER TABLE users MODIFY role ENUM('student','reader','librarian','admin') NOT NULL DEFAULT 'reader'",
    );
    await pool.query("UPDATE users SET role='reader' WHERE role='student'");
    await pool.query(
      "ALTER TABLE users MODIFY role ENUM('reader','librarian','admin') NOT NULL DEFAULT 'reader'",
    );
  }
  await pool.query(
    "INSERT IGNORE INTO reader_profiles(user_id) SELECT id FROM users WHERE role='reader'",
  );
  await pool.query(
    "INSERT IGNORE INTO schema_migrations(version) VALUES('002_library_physical')",
  );
  await pool.query(
    "INSERT IGNORE INTO schema_migrations(version) VALUES('003_document_covers')",
  );
}
async function main() {
  const pool = mysql.createPool(config());
  try {
    let approvedInventory;
    if (process.argv.includes("--approved-inventory")) {
      const file =
        process.argv[process.argv.indexOf("--approved-inventory") + 1];
      approvedInventory = JSON.parse(await fs.readFile(file, "utf8"));
    }
    await migrate(pool, { approvedInventory });
    console.log("Schema thư viện sẵn sàng. Không thêm dữ liệu giả.");
  } finally {
    await pool.end();
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.code || e.message);
    process.exitCode = 1;
  });
module.exports = { config, migrate, runSql, applyManagedStudents };
