const { test } = require("node:test");
const assert = require("node:assert/strict");
const mysql = require("mysql2/promise");
const { config, migrate } = require("../scripts/migrate");
test("Library migration creates real library tables and preserves accounts", async () => {
  const c = await mysql.createConnection(config(null));
  const name = "uniborrow_test_migration_" + Date.now();
  let created = false;
  try {
    await c.query("CREATE DATABASE ??", [name]);
    created = true;
    await c.changeUser({ database: name });
    await migrate(c);
    const [rows] = await c.query("SHOW TABLES");
    const names = rows.map((r) => Object.values(r)[0]);
    assert.ok(names.includes("documents"), "documents table required");
    assert.ok(names.includes("loans"));
    assert.ok(!names.includes("equipment"));
    await c.query(
      "INSERT INTO users(name,email,password,role) VALUES('Test','t@example.test','preserved','reader')",
    );
    await migrate(c);
    assert.equal((await c.query("SELECT COUNT(*) n FROM users"))[0][0].n, 1);
  } finally {
    if (created) await c.query("DROP DATABASE ??", [name]);
    await c.end();
  }
});
