const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const mysql = require("mysql2/promise");
const { config } = require("./migrate");
const { snapshotDatabase, insertSnapshot } = require("./snapshot");
async function backupAndVerify() {
  const snapshot = await snapshotDatabase();
  const folder = path.join(os.homedir(), ".uniborrow-backups");
  await fs.mkdir(folder, { recursive: true });
  const file = path.join(folder, "library-" + Date.now() + ".backup.json");
  await fs.writeFile(file, JSON.stringify(snapshot), {
    flag: "wx",
    mode: 0o600,
  });
  const c = await mysql.createConnection(config(null));
  const name = "uniborrow_test_restore_" + Date.now();
  let created = false;
  try {
    await c.query("CREATE DATABASE ??", [name]);
    created = true;
    await c.changeUser({ database: name });
    await insertSnapshot(c, JSON.parse(await fs.readFile(file, "utf8")));
    // Assets are verified byte-for-byte by their hashes without writing into production storage.
    const { createHash } = require("node:crypto");
    for (const asset of snapshot.assets || [])
      if (
        createHash("sha256")
          .update(Buffer.from(asset.data, "base64"))
          .digest("hex") !== asset.sha256
      )
        throw Error("Hash ảnh backup không khớp.");
    console.log("Backup và phục hồi kiểm chứng thành công:", file);
    return file;
  } finally {
    if (created) await c.query("DROP DATABASE ??", [name]);
    await c.end();
  }
}
if (require.main === module)
  backupAndVerify().catch((e) => {
    console.error(e.code || e.message);
    process.exitCode = 1;
  });
module.exports = { backupAndVerify };
