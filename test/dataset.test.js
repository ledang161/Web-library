const { test } = require("node:test"),
  assert = require("node:assert/strict");
const mysql = require("mysql2/promise"),
  fs = require("node:fs/promises"),
  path = require("node:path");
const { chromium, expect } = require("@playwright/test");
const { config, migrate } = require("../scripts/migrate");
const {
  seedLibrary,
  loadDataset,
  validateDataset,
} = require("../scripts/seed-library");
const { hashPassword } = require("../lib/security");

test(
  "Catalog seed: 100 real editions, safe rerun, concurrent imports, rollback and browser discovery",
  { timeout: 180000 },
  async () => {
    const name = "uniborrow_test_dataset_" + Date.now(),
      atomic = name + "_atomic";
    const c = await mysql.createConnection(config(null));
    let db, server, browser;
    try {
      const dataset = await loadDataset();
      validateDataset(dataset);
      await c.query("CREATE DATABASE ??", [name]);
      await c.changeUser({ database: name });
      await migrate(c);
      const first = await seedLibrary(c, dataset);
      assert.equal(first.insertedDocuments, dataset.documents.length);
      assert.equal(first.insertedCopies, dataset.copies.length);
      const d = dataset.documents[0];
      await c.query(
        "UPDATE documents SET description='Biên tập thủ công' WHERE code=?",
        [d.code],
      );
      const again = await seedLibrary(c, dataset);
      assert.equal(again.insertedDocuments, 0);
      assert.equal(again.insertedCopies, 0);
      assert.equal(again.skippedDocuments, 100);
      const [[edited]] = await c.query(
        "SELECT description FROM documents WHERE code=?",
        [d.code],
      );
      assert.equal(edited.description, "Biên tập thủ công");
      await c.query("CREATE DATABASE ??", [atomic]);
      await c.changeUser({ database: atomic });
      await migrate(c);
      await c.query(
        "INSERT INTO documents(code,title,author,category) VALUES('USER-BOOK','Tài liệu người dùng thêm','Tác giả kiểm thử','general')",
      );
      await c.query(
        "INSERT INTO document_copies(document_id,accession,location) VALUES(1,?,'Vị trí riêng')",
        [dataset.copies.at(-1).accession],
      );
      await assert.rejects(
        seedLibrary(c, dataset),
        (e) => e.code === "ER_DUP_ENTRY",
      );
      const [[rolled]] = await c.query("SELECT COUNT(*) n FROM documents");
      assert.equal(rolled.n, 1);
      await c.query("DELETE FROM document_copies WHERE document_id=1");
      const second = await mysql.createConnection(config(atomic));
      try {
        const result = await Promise.all([
          seedLibrary(c, dataset),
          seedLibrary(second, dataset),
        ]);
        assert.equal(
          result.reduce((n, x) => n + x.insertedDocuments, 0),
          100,
        );
      } finally {
        await second.end();
      }
      const [[kept]] = await c.query(
        "SELECT COUNT(*) n FROM documents WHERE code='USER-BOOK'",
      );
      assert.equal(kept.n, 1);
      const invalid = structuredClone(dataset);
      invalid.documents[0].isbn = "9780000000000";
      assert.throws(() => validateDataset(invalid), /ISBN/);
      await c.changeUser({ database: name });
      process.env.DB_NAME = name;
      process.env.APP_ORIGIN = "";
      process.env.NODE_ENV = "test";
      const app = require("../app");
      db = app.db;
      server = await new Promise((r) => {
        const s = app.app.listen(0, "127.0.0.1", () => r(s));
      });
      const base = "http://127.0.0.1:" + server.address().port;
      const query = await (
        await fetch(
          base + "/api/documents?q=giao%20trinh%20lap%20trinh%20co%20so",
        )
      ).json();
      assert.ok(query.some((x) => x.code === d.code));
      const isbn = dataset.documents.find((x) => x.isbn);
      assert.ok(
        (
          await (await fetch(base + "/api/documents?q=" + isbn.isbn)).json()
        ).some((x) => x.code === isbn.code),
      );
      const snapshot = await require("../scripts/snapshot").snapshotDatabase();
      assert.equal(snapshot.assets.length, 0);
      assert.ok(
        snapshot.tables
          .find((t) => t.name === "documents")
          .rows.some((d) =>
            d.cover_image_path.startsWith("https://covers.openlibrary.org/"),
          ),
      );
      for (const role of ["admin", "librarian", "reader"])
        await c.query(
          "INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)",
          [
            "SEED test " + role,
            role + "@test.local",
            await hashPassword("Testing2026!"),
            role,
          ],
        );
      await require("./helpers/accounts").enrollTestStudents(c);
      browser = await chromium.launch({ headless: true });
      const context = await browser.newContext();
      // External cover transport is tested separately live. Force unavailable provider here to verify the complete local fallback.
      await context.route("https://covers.openlibrary.org/**", (r) =>
        r.fulfill({ status: 404, body: "" }),
      );
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await fs.mkdir(path.join(__dirname, "../test-results/dataset"), {
        recursive: true,
      });
      await page.goto(base);
      await expect(page.locator("#catalog .book-card")).toHaveCount(12);
      await page.screenshot({
        path: "test-results/dataset/home.png",
        fullPage: true,
      });
      await page.locator("#search").fill("giao trinh lap trinh co so");
      await expect(page.locator("#catalog .book-card")).toHaveCount(1);
      await expect(page.locator("#catalog")).toContainText(d.title);
      await page
        .locator("#catalog")
        .getByRole("button", { name: "Chi tiết", exact: true })
        .click();
      await expect(page.locator("#detailDialog")).toBeVisible();
      await page.screenshot({
        path: "test-results/dataset/detail.png",
        fullPage: true,
      });
      await page
        .locator("#detailDialog button")
        .filter({ hasText: "Đóng" })
        .first()
        .click();
      await page.locator(".advanced-filters summary").click();
      await page.locator("#resetFilters").click();
      await expect(page.locator("#catalog .book-card")).toHaveCount(12);
      for (const view of ["grid", "list"]) {
        await page.locator("#" + view + "View").click();
        await page.locator("#catalog").scrollIntoViewIfNeeded();
        await page.screenshot({
          path: "test-results/dataset/catalog-" + view + ".png",
        });
      }
      await page
        .locator("#catalogPagination")
        .getByRole("button", { name: "Trang sau" })
        .click();
      await expect(page.locator("#resultCount")).toContainText("Trang 2");
      for (const role of ["admin", "librarian"]) {
        await page.goto(base + "/login");
        await expect(page.locator("#authSubmit")).toBeEnabled();
        await page.locator("#authEmail").fill(role + "@test.local");
        await page.locator("#authPassword").fill("Testing2026!");
        await page.locator("#authSubmit").click();
        await expect(page).toHaveURL(base + "/admin");
        await expect(page.locator("#currentUser")).toContainText(role);
        const stats = await page.evaluate(
          async () => await (await fetch("/api/stats")).json(),
        );
        assert.equal(stats.documents, 100);
        assert.equal(stats.copies, dataset.copies.length);
        await page.screenshot({
          path: "test-results/dataset/" + role + "-dashboard.png",
        });
        await page.locator("#logout").click();
        await expect(page.locator("#authSubmit")).toBeVisible();
        await expect(page.locator("#authSubmit")).toBeEnabled();
        await page.waitForLoadState("networkidle");
      }
      for (const width of [390, 360]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(base);
        await expect(page.locator("#catalog .book-card")).toHaveCount(12);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        await page.screenshot({
          path: "test-results/dataset/mobile-" + width + ".png",
          fullPage: true,
        });
      }
      // Covers API redirects to Internet Archive storage. Check that host in a real browser.
      await context.route(
        "https://archive.org/download/uniborrow-csp-test/cover.jpg",
        async (route) =>
          route.fulfill({
            status: 200,
            contentType: "image/webp",
            body: await fs.readFile(
              path.join(
                __dirname,
                "../public/assets/images/library-helsinki-640.webp",
              ),
            ),
          }),
      );
      await page.evaluate(() => {
        const img = new Image();
        img.id = "storage-host-test";
        img.alt = "Ảnh kiểm thử CSP";
        document.body.append(img);
        img.src = "https://archive.org/download/uniborrow-csp-test/cover.jpg";
      });
      await page.waitForFunction(() => {
        const img = document.getElementById("storage-host-test");
        return img.complete && img.naturalWidth > 0;
      });
      assert.deepEqual(errors, []);
      console.log(
        JSON.stringify({
          dataset: first,
          browser: "pass; provider-offline fallback verified",
        }),
      );
    } finally {
      await browser?.close();
      if (server) await new Promise((r) => server.close(r));
      await db?.end();
      await c.changeUser({
        database: process.env.DB_NAME === name ? null : undefined,
      });
      for (const n of [atomic, name])
        await c.query("DROP DATABASE IF EXISTS ??", [n]);
      await c.end();
    }
  },
);
