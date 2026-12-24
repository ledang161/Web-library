const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path");
const { execFileSync } = require("node:child_process");
const mysql = require("mysql2/promise"),
  sharp = require("sharp");
const { config, migrate } = require("../scripts/migrate");

test(
  "Covers: additive migration, real image validation, authorization, backup and deletion",
  { timeout: 90000 },
  async () => {
    const name = "uniborrow_test_covers_" + Date.now(),
      restored = name + "_restore";
    const temp = await fs.mkdtemp(path.join(os.tmpdir(), "uniborrow-covers-"));
    const c = await mysql.createConnection(config(null));
    let server,
      db,
      createdRestore = false;
    try {
      await c.query("CREATE DATABASE ??", [name]);
      await c.changeUser({ database: name });
      const old = execFileSync("git", ["show", "ed26c86:db/schema.sql"], {
        encoding: "utf8",
      });
      for (const sql of old
        .split(";")
        .map((x) => x.trim())
        .filter(Boolean))
        await c.query(sql);
      await c.query(
        "INSERT INTO documents(code,title,author,category) VALUES('COVER01','Tài liệu kiểm thử ảnh','Tác giả kiểm thử','specialist')",
      );
      const [[before]] = await c.query("SELECT * FROM documents WHERE id=1");
      await migrate(c);
      await migrate(c);
      const [[after]] = await c.query("SELECT * FROM documents WHERE id=1");
      for (const key of Object.keys(before))
        assert.deepEqual(after[key], before[key]);
      assert.equal(after.cover_image_path, "");
      process.env.DB_NAME = name;
      process.env.APP_ORIGIN = "";
      process.env.NODE_ENV = "test";
      process.env.COVER_STORAGE_DIR = path.join(temp, "uploads");
      const app = require("../app");
      db = app.db;
      server = await new Promise((r) => {
        const s = app.app.listen(0, "127.0.0.1", () => r(s));
      });
      const base = "http://127.0.0.1:" + server.address().port;
      function client() {
        let cookie = "",
          csrf = "";
        return {
          async call(url, method = "GET", data, raw = false, headers = {}) {
            const response = await fetch(base + url, {
              method,
              headers: {
                Cookie: cookie,
                Origin: base,
                "X-CSRF-Token": csrf,
                ...(data === undefined
                  ? {}
                  : { "Content-Type": raw ? "image/png" : "application/json" }),
                ...headers,
              },
              body:
                data === undefined
                  ? undefined
                  : raw
                    ? data
                    : JSON.stringify(data),
            });
            for (const h of response.headers.getSetCookie())
              if (h.startsWith("ub_session=")) cookie = h.split(";")[0];
            let body = {};
            if (response.headers.get("content-type")?.includes("json"))
              body = await response.json();
            if (body.csrfToken) csrf = body.csrfToken;
            return { status: response.status, body, response };
          },
        };
      }
      const admin = client(),
        student = client(),
        anon = client();
      for (const [cl, email] of [
        [admin, "admin@test.local"],
        [student, "reader@test.local"],
      ]) {
        await cl.call("/api/auth/me");
        await require('./helpers/accounts').provisionAccount(c,{email, role:cl===admin?'admin':'reader'});
        const r = await cl.call("/api/auth/login", "POST", {
          name: "Test",
          email,
          password: "Testing2026!",
        });
        assert.equal(r.status, 200);
        if (cl === admin)
          await c.query("UPDATE users SET role='admin' WHERE id=?", [
            r.body.user.id,
          ]);
      }
      const image = await sharp({
        create: { width: 320, height: 480, channels: 3, background: "#142d4e" },
      })
        .png()
        .toBuffer();
      const endpoint =
        "/api/documents/1/cover?rights_confirmed=true&kind=official&source=" +
        encodeURIComponent("Ảnh thử nghiệm do test tạo");
      assert.equal(
        (await anon.call(endpoint, "POST", image, true)).status,
        401,
      );
      assert.equal(
        (await student.call(endpoint, "POST", image, true)).status,
        403,
      );
      assert.equal(
        (
          await admin.call(endpoint, "POST", image, true, {
            "X-CSRF-Token": "invalid",
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await admin.call(
            "/api/documents/1/cover?source=test",
            "POST",
            image,
            true,
          )
        ).status,
        400,
      );
      assert.equal(
        (
          await admin.call(endpoint, "POST", Buffer.from("<svg/>"), true, {
            "Content-Type": "image/svg+xml",
          })
        ).status,
        415,
      );
      assert.equal(
        (await admin.call(endpoint, "POST", Buffer.from("not an image"), true))
          .status,
        400,
      );
      assert.equal(
        (
          await admin.call(
            endpoint,
            "POST",
            Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
            true,
          )
        ).status,
        400,
      );
      assert.equal(
        (
          await admin.call(endpoint, "POST", image, true, {
            "Content-Type": "image/jpeg",
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await admin.call(
            endpoint,
            "POST",
            Buffer.alloc(5 * 1024 * 1024 + 1),
            true,
          )
        ).status,
        413,
      );
      const huge = await sharp({
        create: { width: 5000, height: 5000, channels: 3, background: "#fff" },
      })
        .png()
        .toBuffer();
      assert.equal(
        (await admin.call(endpoint, "POST", huge, true)).status,
        400,
      );
      let r = await admin.call(endpoint, "POST", image, true);
      assert.equal(r.status, 200);
      const first = r.body.cover_image_path;
      assert.match(first, /^\/media\/covers\/[a-f0-9-]{36}\.webp$/);
      const served = await fetch(base + first);
      assert.equal(served.status, 200);
      assert.equal(
        (await sharp(Buffer.from(await served.arrayBuffer())).metadata())
          .format,
        "webp",
      );
      const detail = (await admin.call("/api/documents/1")).body;
      assert.equal(detail.cover_image_source, "Ảnh thử nghiệm do test tạo");
      assert.equal(detail.cover_image_kind, "official");
      const files = await fs.readdir(process.env.COVER_STORAGE_DIR);
      assert.equal(
        (
          await admin.call(
            endpoint.replace("/1/", "/999/"),
            "POST",
            image,
            true,
          )
        ).status,
        404,
      );
      assert.deepEqual(await fs.readdir(process.env.COVER_STORAGE_DIR), files);
      const { backupAndVerify } = require("../scripts/backup");
      const file = await backupAndVerify();
      const snapshot = JSON.parse(await fs.readFile(file, "utf8"));
      assert.equal(snapshot.assets.length, 1);
      await c.query("CREATE DATABASE ??", [restored]);
      createdRestore = true;
      await c.changeUser({ database: restored });
      await require("../scripts/snapshot").insertSnapshot(c, snapshot);
      const originalDir = process.env.COVER_STORAGE_DIR;
      process.env.COVER_STORAGE_DIR = path.join(temp, "restored-assets");
      await require("../lib/cover-images").importAssets(snapshot.assets);
      const recovered = await fs.readFile(
        path.join(process.env.COVER_STORAGE_DIR, snapshot.assets[0].name),
      );
      assert.equal(recovered.toString("base64"), snapshot.assets[0].data);
      await assert.rejects(
        require("../lib/cover-images").importAssets([
          { ...snapshot.assets[0], name: "../../outside.webp" },
        ]),
      );
      process.env.COVER_STORAGE_DIR = originalDir;
      assert.equal(
        (await admin.call("/api/documents/1/cover", "DELETE")).status,
        200,
      );
      assert.equal(
        (await admin.call("/api/documents/1")).body.cover_image_path,
        "",
      );
      assert.deepEqual(await fs.readdir(originalDir), []);
      const stats = (await admin.call("/api/stats")).body;
      assert.equal(stats.available_copies, 0);
      assert.equal(stats.pending_renewals, 0);
      assert.deepEqual(stats.charts.categories, []);
      assert.equal((await student.call("/api/stats")).status, 403);
    } finally {
      if (server) await new Promise((r) => server.close(r));
      if (db) await db.end();
      await c.query("DROP DATABASE ??", [name]);
      if (createdRestore) await c.query("DROP DATABASE ??", [restored]);
      await c.end();
      await fs.rm(temp, { recursive: true, force: true });
    }
  },
);
