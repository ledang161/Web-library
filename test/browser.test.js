const { test } = require("node:test");
const assert = require("node:assert/strict");
const { chromium, expect } = require("@playwright/test");
const mysql = require("mysql2/promise");
const { config, migrate } = require("../scripts/migrate");
const { hashPassword } = require("../lib/security");
const fs = require("node:fs/promises");
test(
  "Browser library desktop/mobile full circulation and printable forms",
  { timeout: 180000 },
  async () => {
    const c = await mysql.createConnection(config(null)),
      name = "uniborrow_test_browser_" + Date.now();
    let server, browser, db;
    try {
      await c.query("CREATE DATABASE ??", [name]);
      await c.changeUser({ database: name });
      await migrate(c);
      await c.query(
        "INSERT INTO users(name,email,password,role) VALUES('Admin','admin@test.local',?,'admin')",
        [await hashPassword("Testing2026!")],
      );
      process.env.DB_NAME = name;
      process.env.APP_ORIGIN = "";
      process.env.NODE_ENV = "test";
      const m = require("../app");
      db = m.db;
      server = await new Promise((r) => {
        const s = m.app.listen(0, "127.0.0.1", () => r(s));
      });
      const base = "http://127.0.0.1:" + server.address().port;
      browser = await chromium.launch();
      const errors = [];
      const student = await browser.newPage();
      student.on("pageerror", (e) => errors.push(e.message));
      await student.goto(base);
      await student.locator("#authSwitch").click();
      await student.locator("#authName").fill("Bạn đọc thử");
      await student.locator("#authEmail").fill("reader@test.local");
      await student.locator("#authPassword").fill("Testing2026!");
      await student.locator("#authSubmit").click();
      await expect(student.locator("#currentUser")).toContainText(
        "Bạn đọc thử",
      );
      const admin = await browser.newPage();
      admin.on("pageerror", (e) => errors.push(e.message));
      await admin.goto(base);
      await admin.locator("#authEmail").fill("admin@test.local");
      await admin.locator("#authPassword").fill("Testing2026!");
      await admin.locator("#authSubmit").click();
      await admin.locator("#adminLink").click();
      await expect(
        admin.getByRole("heading", { name: "Thư viện UniBorrow", exact: true }),
      ).toBeVisible();
      const submit = async () =>
        admin
          .locator("#editorForm")
          .getByRole("button", { name: "Lưu", exact: true })
          .click();
      await admin
        .getByRole("button", { name: "Xác minh bạn đọc", exact: true })
        .click();
      await admin.getByLabel("Mã bạn đọc", { exact: true }).fill("R01");
      await admin.getByLabel("Mã thẻ", { exact: true }).fill("C01");
      await admin
        .getByLabel("Ngày hết hạn", { exact: true })
        .fill("2099-12-31");
      await admin.getByLabel("Đã xác minh nhóm", { exact: true }).check();
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await admin
        .getByRole("button", { name: "Thêm tài liệu", exact: true })
        .click();
      await admin.getByLabel("Mã tài liệu", { exact: true }).fill("DOC01");
      await admin.getByLabel("Nhan đề", { exact: true }).fill("Sách kiểm thử");
      await admin.getByLabel("Tác giả", { exact: true }).fill("Tác giả thử");
      await admin
        .getByLabel("Nhóm chính sách", { exact: true })
        .selectOption("specialist");
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await admin
        .locator("#catalog")
        .getByRole("button", { name: "Chi tiết", exact: true })
        .click();
      await admin
        .getByRole("button", { name: "Thêm bản tài liệu", exact: true })
        .click();
      await admin.getByLabel("Số ĐKCB", { exact: true }).fill("COPY01");
      await admin.getByLabel("Vị trí giá", { exact: true }).fill("A01");
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await student.reload();
      await student
        .locator("#catalog")
        .getByRole("button", { name: "Thêm vào phiếu", exact: true })
        .click();
      await student
        .getByLabel("Cam kết sử dụng đúng nội quy", { exact: true })
        .check();
      await student
        .getByRole("button", { name: "Gửi phiếu mượn", exact: true })
        .click();
      await expect(student.locator("#requests")).toContainText("Chờ duyệt");
      await admin.locator("#refresh").click();
      const request = admin.locator("#requests [data-request-id]").first();
      await request
        .getByRole("button", { name: "Tìm và xác nhận bản", exact: true })
        .click();
      await admin
        .locator("#editorForm select")
        .first()
        .selectOption({ label: "COPY01 · A01 · Sẵn sàng" });
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      async function confirm(button) {
        await button.click();
        await admin.locator("#confirmYes").click();
        await expect(admin.locator("#confirmDialog")).not.toBeVisible();
      }
      await confirm(
        request.getByRole("button", { name: "Duyệt", exact: true }),
      );
      await request
        .getByRole("button", { name: "Cho mượn", exact: true })
        .click();
      await admin
        .getByLabel("Đã xuất trình và kiểm tra thẻ", { exact: true })
        .check();
      await admin
        .getByLabel("Bạn đọc đã kiểm nhận sách và nhận lại thẻ", {
          exact: true,
        })
        .check();
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await expect(admin.locator("#loans")).toContainText("Đang mượn");
      await admin.setViewportSize({ width: 375, height: 812 });
      let l = admin.locator("#loans [data-loan-id]").first();
      await confirm(
        l.getByRole("button", { name: "Tiếp nhận trả", exact: true }),
      );
      await confirm(
        l.getByRole("button", { name: "Thu hồi bình thường", exact: true }),
      );
      await admin
        .locator("#catalog")
        .getByRole("button", { name: "Chi tiết", exact: true })
        .click();
      await confirm(
        admin.getByRole("button", { name: "Xếp giá", exact: true }),
      );
      await expect(admin.locator("#detailContent")).toContainText("Sẵn sàng");
      await admin.locator("#closeDetail").click();
      await admin.locator("#reportForm").selectOption("BM02");
      await admin.locator("#previewReport").click();
      await expect(admin.locator("#printArea")).toContainText("SỔ MƯỢN");
      await expect(admin.locator("#printArea")).toContainText("COPY01");
      assert.equal(
        await admin.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      await fs.mkdir("test-results", { recursive: true });
      await admin.screenshot({
        path: "test-results/library-admin-mobile.png",
        fullPage: true,
      });
      await student.setViewportSize({ width: 375, height: 812 });
      await student.reload();
      await expect(student.locator("#loans")).toContainText("Đã thu hồi");
      assert.equal(
        await student.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      await student.screenshot({
        path: "test-results/library-reader-mobile.png",
        fullPage: true,
      });

      // Further staff/reader forms use the same real MySQL test database.
      await admin
        .locator("#catalog")
        .getByRole("button", { name: "Chi tiết", exact: true })
        .click();
      await admin
        .getByRole("button", { name: "Thêm bản tài liệu", exact: true })
        .click();
      await admin.getByLabel("Số ĐKCB", { exact: true }).fill("COPY02");
      await admin.getByLabel("Vị trí giá", { exact: true }).fill("A02");
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await student
        .locator("#catalog")
        .getByRole("button", { name: "Thêm vào phiếu", exact: true })
        .click();
      await student
        .getByLabel("Cam kết sử dụng đúng nội quy", { exact: true })
        .check();
      await student
        .getByRole("button", { name: "Gửi phiếu mượn", exact: true })
        .click();
      await expect(student.locator("#requests [data-request-id]")).toHaveCount(
        2,
      );
      await admin.locator("#refresh").click();
      const nextRequest = admin.locator("#requests [data-request-id]").first();
      await nextRequest
        .getByRole("button", { name: "Tìm và xác nhận bản", exact: true })
        .click();
      await admin
        .locator("#editorForm select")
        .first()
        .selectOption({ label: "COPY01 · A01 · Sẵn sàng" });
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await confirm(
        nextRequest.getByRole("button", { name: "Duyệt", exact: true }),
      );
      await nextRequest
        .getByRole("button", { name: "Cho mượn", exact: true })
        .click();
      await admin
        .getByLabel("Đã xuất trình và kiểm tra thẻ", { exact: true })
        .check();
      await admin
        .getByLabel("Bạn đọc đã kiểm nhận sách và nhận lại thẻ", {
          exact: true,
        })
        .check();
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await student.reload();
      await student
        .getByRole("button", { name: "Yêu cầu gia hạn", exact: true })
        .click();
      await expect(student.locator("#renewals")).toContainText("Chờ duyệt");
      await admin.locator("#refresh").click();
      await admin
        .getByRole("button", { name: "Duyệt gia hạn", exact: true })
        .click();
      await admin
        .getByLabel("Đã xuất trình và kiểm tra thẻ", { exact: true })
        .check();
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await expect(admin.locator("#renewals")).toContainText("Đã duyệt");
      await student
        .locator("#catalog")
        .getByRole("button", { name: "Đặt trước", exact: true })
        .click();
      await student.locator("#confirmYes").click();
      await expect(student.locator("#reservations")).toContainText(
        "Sẵn sàng nhận",
      );
      await student
        .getByRole("button", { name: "Hủy đặt trước", exact: true })
        .click();
      await student.locator("#confirmYes").click();
      await expect(student.locator("#reservations")).toContainText("Đã hủy");
      await c.query(
        "UPDATE loans SET checkout_date='2020-01-01',due_date='2020-01-10' WHERE state='borrowed'",
      );
      await admin.locator("#refresh").click();
      await admin
        .getByRole("button", { name: "Thông báo quá hạn", exact: true })
        .click();
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await expect(admin.locator("#notices")).toContainText(
        "Thông báo trả tài liệu quá hạn",
      );
      for (const [form, id, heading] of [
        ["BM01", "2", "PHIẾU YÊU CẦU"],
        ["BM03", "", "NỘI QUY"],
        ["BM04", "", "DANH SÁCH"],
        ["BM05", "1", "THÔNG BÁO"],
      ]) {
        await admin.locator("#reportForm").selectOption(form);
        await admin.locator("#reportId").fill(id);
        await admin.locator("#previewReport").click();
        await expect(admin.locator("#printArea")).toContainText(heading);
      }
      const activeLoan = admin
        .locator("#loans [data-loan-id]")
        .filter({ hasText: "Đang mượn" });
      await confirm(
        activeLoan.getByRole("button", { name: "Tiếp nhận trả", exact: true }),
      );
      const receivedLoan = admin
        .locator("#loans [data-loan-id]")
        .filter({ hasText: "Đã tiếp nhận" });
      await receivedLoan
        .getByRole("button", { name: "Ghi nhận hỏng", exact: true })
        .click();
      await admin
        .getByLabel("Nội dung sự việc", { exact: true })
        .fill("Bìa bị hỏng đã kiểm tra tại quầy");
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await expect(admin.locator("#incidents")).toContainText("Bìa bị hỏng");
      await admin
        .getByRole("button", { name: "Hoàn tất xử lý", exact: true })
        .click();
      await admin
        .getByLabel("Kết quả xử lý, căn cứ", { exact: true })
        .fill("Đã hoàn tất xử lý và phục hồi bản đủ điều kiện xếp giá");
      await admin
        .getByLabel("Đã thu hồi bản đủ điều kiện xếp giá", { exact: true })
        .check();
      await submit();
      await expect(admin.locator("#editorDialog")).not.toBeVisible();
      await expect(admin.locator("#incidents")).toContainText("Đã giải quyết");
      await student.reload();
      await expect(student.locator("#notices")).toContainText(
        "Thông báo trả tài liệu quá hạn",
      );
      assert.deepEqual(errors, []);
    } catch (error) {
      if (browser) {
        for (const ctx of browser.contexts())
          for (const p of ctx.pages()) {
            console.log(
              "FAILED PAGE",
              await p.title(),
              (await p.locator("body").innerText()).slice(-4000),
            );
          }
      }
      throw error;
    } finally {
      if (browser) await browser.close();
      if (server) await new Promise((r) => server.close(r));
      if (db) await db.end();
      await c.query("DROP DATABASE ??", [name]);
      await c.end();
    }
  },
);
