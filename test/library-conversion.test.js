const { test } = require("node:test");
const assert = require("node:assert/strict");
const mysql = require("mysql2/promise");
const { execFileSync } = require("node:child_process");
const { config, migrate } = require("../scripts/migrate");
test(
  "Confirmed migration removes only approved legacy rows and preserves users/sessions",
  { timeout: 30000 },
  async () => {
    const c = await mysql.createConnection(config(null));
    const name = "uniborrow_test_conversion_" + Date.now();
    try {
      await c.query("CREATE DATABASE ??", [name]);
      await c.changeUser({ database: name });
      const sql = execFileSync("git", ["show", "bf75677:db/schema.sql"], {
        encoding: "utf8",
      });
      for (const s of sql
        .split(";")
        .map((x) => x.trim())
        .filter(Boolean))
        await c.query(s);
      await c.query(
        "INSERT INTO users(name,email,password,role) VALUES('Reader','migration@test.local','preserve-hash','student')",
      );
      await c.query(
        "INSERT INTO sessions VALUES('test-session',1,'test-csrf','2099-01-01')",
      );
      await c.query(
        "INSERT INTO equipment(name,category,quantity,status) VALUES('Old','Old',2,'available')",
      );
      await c.query(
        "INSERT INTO borrow_requests(user_id,borrow_date,return_date,status,note) VALUES(1,'2020-01-01','2020-01-02','returned','Old')",
      );
      await c.query(
        "INSERT INTO borrow_details(request_id,equipment_id,quantity) VALUES(1,1,1)",
      );
      const approved = {};
      for (const table of ["equipment", "borrow_requests", "borrow_details"])
        approved[table] = (
          await c.query("SELECT * FROM ?? ORDER BY id", [table])
        )[0];
      await assert.rejects(migrate(c));
      assert.equal(
        (await c.query("SELECT COUNT(*) n FROM equipment"))[0][0].n,
        1,
      );
      await c.query("UPDATE equipment SET quantity=3");
      await assert.rejects(migrate(c, { approvedInventory: approved }));
      await c.query("UPDATE equipment SET quantity=2");
      await migrate(c, { approvedInventory: approved });
      await migrate(c);
      const [[user]] = await c.query("SELECT password,role FROM users");
      assert.equal(user.password, "preserve-hash");
      assert.equal(user.role, "reader");
      assert.equal(
        (await c.query("SELECT COUNT(*) n FROM sessions"))[0][0].n,
        1,
      );
      const names = (await c.query("SHOW TABLES"))[0].map(
        (r) => Object.values(r)[0],
      );
      for (const old of ["equipment", "borrow_requests", "borrow_details"])
        assert.equal(names.includes(old), false);
    } finally {
      await c.query("DROP DATABASE ??", [name]);
      await c.end();
    }
  },
);
