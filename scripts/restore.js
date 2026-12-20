const fs = require("node:fs/promises");
const mysql = require("mysql2/promise");
const { config } = require("./migrate");
const { allowedTables, insertSnapshot } = require("./snapshot");
async function restore(file, database = "uniborrow_restore_" + Date.now()) {
  if (!/^uniborrow_restore_[A-Za-z0-9_]+$/.test(database))
    throw Error("Chỉ phục hồi vào database mới có tiền tố uniborrow_restore_.");
  const snapshot = JSON.parse(await fs.readFile(file, "utf8"));
  const allowed = await allowedTables();
  if (
    !Array.isArray(snapshot.tables) ||
    snapshot.tables.some(
      (t) =>
        !allowed.includes(t.name) ||
        !Array.isArray(t.rows) ||
        !Array.isArray(t.generated),
    )
  )
    throw Error("Backup không đúng schema thư viện.");
  const c = await mysql.createConnection(config(null));
  try {
    await c.query("CREATE DATABASE ??", [database]);
    await c.changeUser({ database });
    await insertSnapshot(c, snapshot);
    await require("../lib/cover-images").importAssets(snapshot.assets);
    console.log("Đã phục hồi database mới:", database);
    return database;
  } finally {
    await c.end();
  }
}
if (require.main === module)
  restore(process.argv[2], process.argv[3]).catch((e) => {
    console.error(e.code || e.message);
    process.exitCode = 1;
  });
module.exports = { restore };
