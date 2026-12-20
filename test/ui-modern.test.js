const { test } = require("node:test");
const assert = require("node:assert/strict");
const { chromium, expect } = require("@playwright/test");
const mysql = require("mysql2/promise"),
  sharp = require("sharp");
const fs = require("node:fs/promises"),
  path = require("node:path"),
  os = require("node:os");
const { config, migrate } = require("../scripts/migrate");
const { hashPassword } = require("../lib/security");

test(
  "Modern library UI: real data, pagination, filters, cover lifecycle, reader history and keyboard",
  { timeout: 180000 },
  async () => {
    const name = "uniborrow_test_modern_" + Date.now(),
      temp = await fs.mkdtemp(path.join(os.tmpdir(), "uniborrow-modern-"));
    const c = await mysql.createConnection(config(null));
    let browser, server, db;
    try {
      await c.query("CREATE DATABASE ??", [name]);
      await c.changeUser({ database: name });
      await migrate(c);
      const hash = await hashPassword("Testing2026!");
      for (const [id, role] of [
        [1, "admin"],
        [2, "reader"],
        [3, "librarian"],
      ])
        await c.query(
          "INSERT INTO users(id,name,email,password,role) VALUES(?,?,?,?,?)",
          [id, "Tài khoản kiểm thử " + role, role + "@test.local", hash, role],
        );
      await c.query(
        "INSERT INTO reader_profiles(user_id,reader_code,reader_type,verified) VALUES(2,'READER02','faculty',true)",
      );
      await c.query(
        "INSERT INTO library_cards(user_id,code,valid_from,valid_until) VALUES(2,'CARD02','2026-01-01','2099-12-31')",
      );
      for (let i = 0; i < 36; i++)
        await c.query(
          "INSERT INTO documents(code,title,author,category,isbn,publisher,publication_year,keywords,course_code) VALUES(?,?,?,'specialist',?,?,?,?,?)",
          [
            "CAT" + String(i).padStart(2, "0"),
            "Tài liệu kiểm thử " + String(i).padStart(2, "0"),
            i === 0 ? "Tác giả A" : "Tác giả B",
            "978" + String(i + 1).padStart(10, "0"),
            i === 0 ? "NXB Đại học" : "NXB Kiểm thử",
            i === 0 ? 2020 : 2024,
            i === 0 ? "kỹ thuật" : "khoa học",
            "COURSE" + i,
          ],
        );
      await c.query(
        "INSERT INTO document_copies(id,document_id,accession,location,status) VALUES(1,1,'COPY01','A1','borrowed'),(2,2,'COPY02','A2','borrowed'),(3,1,'COPY03','A3','available')",
      );
      for (let i = 1; i <= 3; i++) {
        await c.query(
          "INSERT INTO library_requests(id,user_id,source,status,note,agreement,created_by) VALUES(?,2,'online',?,'Test',true,2)",
          [i, i === 3 ? "returned" : "borrowed"],
        );
        await c.query(
          "INSERT INTO library_request_items(id,request_id,document_id,copy_id,in_subject) VALUES(?,?,?,?,?)",
          [i, i, i === 2 ? 2 : 1, i, i === 1],
        );
        await c.query(
          "INSERT INTO loans(id,request_item_id,user_id,copy_id,checkout_date,due_date,max_renewals,policy_json,state,closed_at,staff_id) VALUES(?,?,2,?,'2026-01-01',?,2,'{}',?,?,1)",
          [
            i,
            i,
            i,
            i === 1 ? null : "2026-01-05",
            i === 3 ? "closed" : "borrowed",
            i === 3 ? "2026-02-01 10:00:00" : null,
          ],
        );
      }
      await c.query("UPDATE loans SET closed_at=NOW() WHERE id=3");
      process.env.DB_NAME = name;
      process.env.APP_ORIGIN = "";
      process.env.NODE_ENV = "test";
      process.env.COVER_STORAGE_DIR = path.join(temp, "covers");
      const app = require("../app");
      db = app.db;
      server = await new Promise((resolve) => {
        const s = app.app.listen(0, "127.0.0.1", () => resolve(s));
      });
      const base = "http://127.0.0.1:" + server.address().port;
      browser = await chromium.launch();
      const admin = await browser.newPage({
          viewport: { width: 1536, height: 960 },
        }),
        reader = await browser.newPage();
      const errors = [],
        failures = [];
      for (const p of [admin, reader]) {
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        p.on("requestfailed", (r) =>
          failures.push(r.url() + ": " + r.failure()?.errorText),
        );
      }
      const login = async (page, role) => {
        await page.goto(base + "/login");
        await expect(page.locator("#authSubmit")).toBeEnabled();
        await page
          .getByRole("button", { name: "Hiện mật khẩu", exact: true })
          .click();
        await expect(page.locator("#authPassword")).toHaveAttribute(
          "type",
          "text",
        );
        await page
          .getByRole("button", { name: "Ẩn mật khẩu", exact: true })
          .click();
        await page.locator("#authEmail").fill(role + "@test.local");
        await page.locator("#authPassword").fill("Testing2026!");
        await page.locator("#authSubmit").click();
        await expect(page.locator("#currentUser")).toContainText(
          "Tài khoản kiểm thử " + role,
        );
        await expect(page).toHaveURL(
          role === "reader" ? base + "/#my-library" : base + "/admin",
        );
      };
      await login(admin, "admin");
      await expect(admin.locator("#catalog .book-card")).toHaveCount(12);
      const metrics = await admin.evaluate(
        async () => await (await fetch("/api/stats")).json(),
      );
      assert.equal(metrics.available_copies, 1);
      assert.equal(metrics.borrowed_copies, 2);
      assert.equal(metrics.overdue, 1);
      assert.deepEqual(metrics.charts.returns, []); // Closing a record alone is not a physical return.
      await admin.locator("#listView").click();
      await expect(admin.locator("#catalog")).toHaveClass(/catalog-list/);
      await expect(admin.locator("#listView")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await admin
        .locator("#catalogPagination")
        .getByRole("button", { name: "Trang sau" })
        .click();
      await expect(admin.locator("#resultCount")).toContainText("Trang 2 / 3");
      await expect(admin.locator("#catalog")).not.toContainText(
        "Tài liệu kiểm thử 00",
      );
      await admin.locator(".advanced-filters summary").click();
      await admin.locator("#authorFilter").fill("Tác giả A");
      await expect(admin.locator("#catalog .book-card")).toHaveCount(1);
      await expect(admin.locator("#catalog")).toContainText("CAT00");
      await admin.locator("#publisherFilter").fill("Không có nhà xuất bản này");
      await expect(admin.locator("#catalog")).toContainText("Chưa tìm thấy");
      await admin.locator("#resetFilters").click();
      await expect(admin.locator("#catalog .book-card")).toHaveCount(12);
      await admin.locator("#subjectFilter").fill("kỹ thuật");
      await admin.locator("#yearFrom").fill("2020");
      await admin.locator("#yearTo").fill("2020");
      await expect(admin.locator("#catalog .book-card")).toHaveCount(1);
      await admin.locator("#availabilityFilter").selectOption("available");
      await expect(admin.locator("#catalog")).toContainText("CAT00");
      await admin.locator("#resetFilters").click();
      await admin.locator("#gridView").click();
      const image = await sharp({
        create: { width: 320, height: 480, channels: 3, background: "#142d4e" },
      })
        .png()
        .toBuffer();
      await admin
        .getByRole("button", { name: "Thêm tài liệu", exact: true })
        .click();
      await admin.getByLabel("Mã tài liệu", { exact: true }).fill("NEWCOVER");
      await admin
        .getByLabel("Nhan đề", { exact: true })
        .fill("AA Tài liệu bìa kiểm thử");
      await admin
        .getByLabel("Tác giả", { exact: true })
        .fill("Người biên soạn kiểm thử");
      await admin.locator('input[name="cover_upload"]').setInputFiles({
        name: "cover.png",
        mimeType: "image/png",
        buffer: image,
      });
      await expect(admin.locator(".cover-preview img")).toBeVisible();
      await admin
        .getByLabel("Nguồn / quyền sử dụng ảnh", { exact: true })
        .fill("Ảnh do bộ kiểm thử tạo, không dùng trong vận hành");
      await admin
        .getByLabel("Tôi có quyền sử dụng ảnh và đã chọn đúng loại ảnh", {
          exact: true,
        })
        .check();
      await admin
        .locator("#editorForm")
        .getByRole("button", { name: "Lưu", exact: true })
        .click();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      const book = admin.locator('#catalog [data-document-id="37"]');
      await expect(book).toContainText("AA Tài liệu");
      await expect(book.locator("img")).toHaveAttribute(
        "src",
        /\/media\/covers\/.*\.webp$/,
      );
      await expect(
        admin.locator("#stats .stat-item").first().locator(".stat-value"),
      ).toHaveText("37");
      await book.getByRole("button", { name: "Chi tiết", exact: true }).click();
      await expect(admin.locator("#detailContent")).toContainText(
        "Nguồn ảnh: Ảnh do bộ kiểm thử",
      );
      await admin
        .getByRole("button", { name: "Quản lý ảnh bìa", exact: true })
        .click();
      await admin
        .getByLabel("Nội dung thay thế", { exact: true })
        .fill("Ảnh bìa thử nghiệm đã sửa mô tả");
      await admin
        .getByLabel("Tôi đã kiểm tra và có quyền sử dụng ảnh này", {
          exact: true,
        })
        .check();
      await admin
        .locator("#editorForm")
        .getByRole("button", { name: "Lưu", exact: true })
        .click();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await expect(book.locator("img")).toHaveAttribute(
        "alt",
        "Ảnh bìa thử nghiệm đã sửa mô tả",
      );
      await fs.mkdir("test-results/modern", { recursive: true });
      await admin.locator("#catalogSection").scrollIntoViewIfNeeded();
      await admin.screenshot({
        path: "test-results/modern/catalogue-desktop.png",
      });
      await book.getByRole("button", { name: "Chi tiết", exact: true }).click();
      await admin
        .getByRole("button", { name: "Xóa ảnh bìa", exact: true })
        .click();
      await admin.locator("#confirmYes").click();
      await expect(admin.locator("#confirmDialog")).not.toBeVisible();
      await expect(admin.locator("#detailContent img").first()).toHaveAttribute(
        "src",
        /\/assets\/images\/cover-/,
      );
      await admin.locator("#closeDetail").click();
      const corrupt = "12345678-1234-1234-1234-123456789abc.webp";
      await fs.mkdir(process.env.COVER_STORAGE_DIR, { recursive: true });
      await fs.writeFile(
        path.join(process.env.COVER_STORAGE_DIR, corrupt),
        "corrupt image",
      );
      await c.query(
        "UPDATE documents SET cover_image_path=?,cover_image_kind=? WHERE id=37",
        ["/media/covers/" + corrupt, "official"],
      );
      await login(reader, "reader");
      await expect(reader.locator("#my-library")).toBeInViewport();
      await expect(reader.locator("#loans [data-loan-id]")).toHaveCount(3);
      await expect(reader.locator('#loans [data-loan-id="1"]')).toContainText(
        "Không giới hạn thời gian",
      );
      await expect(
        reader.locator('#loans [data-loan-id="1"] .time-progress'),
      ).toHaveCount(0);
      await reader.locator("#loanFilter").selectOption("overdue");
      await expect(reader.locator("#loans [data-loan-id]")).toHaveCount(1);
      await expect(reader.locator("#loans")).toContainText("COPY02");
      await reader.locator("#loanFilter").selectOption("history");
      await expect(reader.locator("#loans [data-loan-id]")).toHaveCount(1);
      await expect(reader.locator("#loans")).toContainText("Đã thu hồi");
      await reader.locator("#search").fill("NEWCOVER");
      await expect(reader.locator("#catalog .book-card")).toHaveCount(1);
      await expect(reader.locator("#catalog .cover-caption")).toContainText(
        "Ảnh minh họa",
      );
      await expect(reader.locator("#catalog img")).toHaveAttribute(
        "src",
        /\/assets\/images\/cover-/,
      );
      await reader
        .locator("#catalog")
        .getByRole("button", { name: "Chi tiết", exact: true })
        .click();
      await expect(reader.locator("#detailContent"))
        .toContainText("150 ngày")
        .catch(async (error) => {
          console.log(
            "Detail error:",
            await reader.locator("#messageText").textContent(),
            errors,
          );
          throw error;
        });
      await expect(reader.locator("#detailContent")).toContainText(
        "không giới hạn thời gian",
      );
      await reader.locator("#closeDetail").click();
      await reader.setViewportSize({ width: 360, height: 800 });
      await reader.locator("#menuToggle").click();
      await expect(reader.locator("#navDrawer")).toBeVisible();
      await reader
        .locator("#navDrawer")
        .getByRole("link", { name: "Tài liệu của tôi", exact: true })
        .click();
      await expect(reader.locator("#navDrawer")).not.toBeVisible();
      await reader.keyboard.press("Escape");
      await expect(reader.locator("#menuToggle")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await reader.screenshot({
        path: "test-results/modern/reader-mobile.png",
      });
      assert.equal(
        await reader.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      const timing = await reader.evaluate(() => {
        const n = performance.getEntriesByType("navigation")[0];
        return {
          responseMs: n.responseEnd - n.requestStart,
          domMs: n.domContentLoadedEventEnd - n.startTime,
        };
      });
      console.log("Local navigation timing (ms):", JSON.stringify(timing));
      assert.ok(timing.responseMs < 5000);
      await reader.locator("#logout").click();
      await expect(reader.locator("#authSubmit")).toBeVisible();
      await expect(reader.locator("#authSubmit")).toBeEnabled();
      await reader.waitForLoadState("networkidle");
      await reader.goto(base + "/login");
      await reader.keyboard.press("Tab");
      await expect(reader.locator(".skip-link")).toBeFocused();
      assert.deepEqual(errors, []);
      assert.deepEqual(failures, []);
    } finally {
      if (browser) await browser.close();
      if (server) await new Promise((r) => server.close(r));
      if (db) await db.end();
      await c.query("DROP DATABASE ??", [name]);
      await c.end();
      await fs.rm(temp, { recursive: true, force: true });
    }
  },
);
