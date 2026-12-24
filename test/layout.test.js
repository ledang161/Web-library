const { test } = require("node:test");
const assert = require("node:assert/strict");
const { chromium, expect } = require("@playwright/test");
const mysql = require("mysql2/promise");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { config, migrate } = require("../scripts/migrate");
const { hashPassword } = require("../lib/security");

// This uses real browser zoom (chrome.tabs.setZoom), not CSS zoom or pinch scaling.
const sizes = [
  [1920, 1080],
  [1536, 864],
  [1366, 768],
  [1280, 720],
  [768, 1024],
  [390, 844],
  [360, 800],
];
const capture = process.env.UI_CAPTURE || "after";

async function screenshot(page, filename, target) {
  if (target)
    await target.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  // Playwright's element clip assumes zoom=100%; capture the browser surface at real zoom instead.
  const cdp = await page.context().newCDPSession(page);
  try {
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "png",
      fromSurface: true,
      captureBeyondViewport: false,
    });
    await fs.writeFile(filename, Buffer.from(data, "base64"));
  } finally {
    await cdp.detach();
  }
}

async function audit(page) {
  return page.evaluate(() => {
    const issues = [];
    if (document.documentElement.scrollWidth > innerWidth + 1)
      issues.push("page horizontal overflow");
    const scope = document.querySelector("dialog[open]") || document;
    const nodes = [
      ...scope.querySelectorAll("h1,h2,h3,p,label,button,a,.status-badge"),
    ].filter(
      (el) =>
        el.checkVisibility() &&
        !el.closest("[hidden],.sr-only,.skip-link,.toast"),
    );
    for (const el of nodes) {
      const label = el.tagName + ":" + el.textContent.trim().slice(0, 65);
      if (el.scrollWidth > el.clientWidth + 2)
        issues.push("text overflow " + label);
      if (parseFloat(getComputedStyle(el).letterSpacing) < 0)
        issues.push("negative letter spacing " + label);
      const style = getComputedStyle(el);
      if (parseFloat(style.lineHeight) < parseFloat(style.fontSize) * 1.29)
        issues.push("tight line height " + label);
      if (
        el.matches("button") &&
        el.parentElement.matches(".card,.request-card")
      )
        issues.push("ungrouped card action " + label);
      if (
        el.matches(".actions > button") &&
        parseFloat(getComputedStyle(el.parentElement).gap) < 8
      )
        issues.push("insufficient action gap " + label);
    }
    const buttons = nodes.filter((el) => el.matches("button,a.button"));
    for (let i = 0; i < buttons.length; i++) {
      const a = buttons[i].getBoundingClientRect();
      for (const other of buttons.slice(i + 1)) {
        const b = other.getBoundingClientRect();
        if (
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        )
          issues.push(
            "overlapping buttons " +
              buttons[i].textContent +
              "/" +
              other.textContent,
          );
      }
    }
    if (
      /thứ2|thứ6|và13|nhàA4|trình10|ngành5|đượcCBTV|nhất03|cộng3/.test(
        document.body.innerText,
      )
    )
      issues.push("missing spaces in Vietnamese copy");
    return [...new Set(issues)];
  });
}

test(
  "Domain, real browser zoom, Vietnamese layout and all roles with real MySQL",
  { timeout: 300000 },
  async () => {
    const name = "uniborrow_test_layout_" + Date.now();
    const connection = await mysql.createConnection(config(null));
    const extension = await fs.mkdtemp(
      path.join(os.tmpdir(), "uniborrow-layout-"),
    );
    const artifacts = path.resolve("test-results", "layout-" + capture);
    let db, server, browser;
    const failures = [],
      browserErrors = [],
      networkErrors = [];
    try {
      await connection.query("CREATE DATABASE ??", [name]);
      await connection.changeUser({ database: name });
      await migrate(connection);
      const password = await hashPassword("Testing2026!");
      for (const [id, role] of [
        [1, "admin"],
        [2, "librarian"],
        [3, "reader"],
        [4, "reader"],
      ]) {
        await connection.query(
          "INSERT INTO users(id,name,email,password,role) VALUES(?,?,?,?,?)",
          [
            id,
            "Bạn đọc kiểm thử tên tiếng Việt rất dài " + "NguyễnThị".repeat(6),
            role + id + "@test.local",
            password,
            role,
          ],
        );
      }
      await connection.query(
        "INSERT INTO reader_profiles(user_id,reader_code,verified) VALUES(3,'RD03',true),(4,'RD04',true)",
      );
      await connection.query(
        "INSERT INTO library_cards(user_id,code,valid_from,valid_until) VALUES(3,'CARD03','2026-01-01','2099-12-31')",
      );
      await require("./helpers/accounts").enrollTestStudents(connection);
      const title =
        "Tài liệu nghiên cứu tiếng Việt có dấu và tên dài: " +
        "NhanĐềKhôngCóKhoảngTrắng".repeat(9);
      await connection.query(
        "INSERT INTO documents(id,code,title,author,category,description) VALUES(1,'DOC01',?,?,'specialist',?),(2,'DOC02','Tài liệu giáo trình','Tác giả thử','textbook','Mô tả')",
        [
          title,
          "Tác giả kiểm thử " + "TênDài".repeat(35),
          "Nội dung tiếng Việt có dấu. ".repeat(40),
        ],
      );
      await connection.query(
        "INSERT INTO document_copies(id,document_id,accession,location,status) VALUES(1,1,'CP01','Giá A · Tầng 2','borrowed'),(2,1,'CP02','Giá B','borrowed'),(3,1,'CP03','Giá C','damaged'),(4,1,'CP04','Giá D','available'),(5,2,'CP05','Giá E','awaiting_shelving')",
      );
      for (let i = 1; i <= 4; i++) {
        await connection.query(
          "INSERT INTO library_requests(id,user_id,source,status,note,agreement,created_by) VALUES(?,3,'online',?, ?,true,3)",
          [
            i,
            i === 4 ? "pending" : "borrowed",
            "Ghi chú dài cần xuống dòng rõ ràng. ".repeat(12),
          ],
        );
        await connection.query(
          "INSERT INTO library_request_items(id,request_id,document_id,copy_id) VALUES(?,?,1,?)",
          [i, i, i],
        );
        if (i < 4)
          await connection.query(
            "INSERT INTO loans(id,request_item_id,user_id,copy_id,checkout_date,due_date,max_renewals,policy_json,state,staff_id) VALUES(?,?,3,?,'2026-01-01',?,2,'{}',?,1)",
            [
              i,
              i,
              i,
              i === 1 ? "2099-12-15" : "2026-01-15",
              i === 2 ? "received" : i === 3 ? "incident" : "borrowed",
            ],
          );
      }
      await connection.query(
        "INSERT INTO renewal_requests(loan_id,requested_by,reason) VALUES(1,3,?)",
        ["Lý do gia hạn tiếng Việt. ".repeat(20)],
      );
      await connection.query(
        "INSERT INTO reservations(user_id,document_id) VALUES(3,1)",
      );
      await connection.query(
        "INSERT INTO incidents(loan_id,kind,note,staff_id) VALUES(3,'damaged',?,1)",
        ["Tình trạng bản tài liệu cần xử lý. ".repeat(15)],
      );
      await connection.query(
        "INSERT INTO notices(user_id,title,body,due_response,snapshot,staff_id) VALUES(3,'Thông báo trả tài liệu quá hạn',?,'2099-12-31','[]',1)",
        ["Thông báo tiếng Việt dài. ".repeat(30)],
      );
      await connection.query(
        "INSERT INTO loan_events(loan_id,actor_id,action,details) VALUES(1,1,'checkout','{}')",
      );
      process.env.DB_NAME = name;
      process.env.NODE_ENV = "test";
      const appModule = require("../app");
      db = appModule.db;
      server = await new Promise((resolve) => {
        const s = appModule.app.listen(0, "127.0.0.1", () => resolve(s));
      });
      const base = "http://uniborrow.com:" + server.address().port;
      process.env.APP_ORIGIN = base;
      process.env.APP_ORIGIN_ALIASES =
        "http://localhost:" + server.address().port;
      await fs.mkdir(artifacts, { recursive: true });
      await fs.writeFile(
        path.join(extension, "manifest.json"),
        JSON.stringify({
          manifest_version: 3,
          name: "UniBorrow layout test zoom",
          version: "1.0",
          permissions: ["tabs"],
          background: { service_worker: "background.js" },
        }),
      );
      await fs.writeFile(
        path.join(extension, "background.js"),
        "chrome.runtime.onInstalled.addListener(()=>{});",
      );
      browser = await chromium.launchPersistentContext("", {
        channel: "chromium",
        headless: true,
        viewport: { width: 1366, height: 768 },
        args: [
          "--host-resolver-rules=MAP uniborrow.com 127.0.0.1",
          "--no-proxy-server",
          "--disable-extensions-except=" + extension,
          "--load-extension=" + extension,
        ],
      });
      const worker =
        browser.serviceWorkers()[0] ||
        (await browser.waitForEvent("serviceworker"));
      const zoom = async (page, factor) => {
        await page.bringToFront();
        await worker.evaluate(async (factor) => {
          const [tab] = await chrome.tabs.query({ active: true });
          await chrome.tabs.setZoomSettings(tab.id, {
            mode: "automatic",
            scope: "per-tab",
          });
          await chrome.tabs.setZoom(tab.id, factor);
        }, factor);
        await expect
          .poll(() => page.evaluate(() => devicePixelRatio))
          .toBe(factor);
      };
      for (const role of ["anonymous", "reader", "librarian", "admin"]) {
        const page = await browser.newPage();
        page.on("pageerror", (e) => browserErrors.push(e.message));
        page.on("console", (m) => {
          if (m.type() === "error") browserErrors.push(m.text());
        });
        page.on("response", (r) => {
          if (r.status() >= 400) networkErrors.push(`${r.status()} ${r.url()}`);
        });
        page.on("requestfailed", (r) =>
          networkErrors.push(r.url() + ": " + r.failure()?.errorText),
        );
        await page.goto(base);
        await expect(page.locator("#authSubmit")).toBeEnabled();
        await page.evaluate(() => document.fonts.ready);
        if (role !== "anonymous") {
          const id = role === "admin" ? 1 : role === "librarian" ? 2 : 3;
          await page.locator("#authEmail").fill(role + id + "@test.local");
          await page.locator("#authPassword").fill("Testing2026!");
          await page.locator("#authSubmit").click();
          await expect(page.locator("#currentUser")).toContainText(
            "Bạn đọc kiểm thử",
          );
          if (role !== "reader") {
            await page.locator("#adminLink").click();
            await expect(page.locator("#stats")).toContainText("Đầu tài liệu");
            await expect(page.locator("#events")).toContainText("Cho mượn");
            await fs.mkdir("test-results/modern", { recursive: true });
            await screenshot(
              page,
              path.resolve("test-results/modern/" + role + "-dashboard.png"),
            );
          } else
            await expect(page.locator("#notices")).toContainText(
              "Thông báo tiếng Việt dài",
            );
          const cookie = (await browser.cookies()).find(
            (c) => c.name === "ub_session",
          );
          assert.equal(cookie.domain, "uniborrow.com");
          assert.equal(cookie.httpOnly, true);
          assert.equal(cookie.sameSite, "Lax");
          // Mutations from a different site must fail even with a valid session/CSRF token.
          const denied = await fetch(
            "http://127.0.0.1:" + server.address().port + "/api/auth/logout",
            {
              method: "POST",
              headers: {
                Host: new URL(base).host,
                Cookie: "ub_session=" + cookie.value,
                Origin: "http://attacker.invalid",
                "X-CSRF-Token": await page.evaluate(() => UB.session.csrfToken),
              },
            },
          );
          assert.equal(denied.status, 403);
        }
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height });
          for (const factor of [1, 1.25, 1.5]) {
            await zoom(page, factor);
            const tag = `${role}-${width}x${height}-${factor}`;
            const check = async (suffix) => {
              for (const issue of await audit(page))
                failures.push(tag + suffix + ": " + issue);
            };
            await check(" page");
            if ([1366, 390].includes(width) && factor === 1) {
              await page.locator("#catalog").scrollIntoViewIfNeeded();
              await screenshot(page, path.join(artifacts, tag + ".png"));
            }
            await page
              .locator("#catalog")
              .getByRole("button", { name: "Chi tiết", exact: true })
              .first()
              .click();
            await expect(page.locator("#detailDialog")).toBeVisible();
            await check(" detail");
            await page.locator("#closeDetail").click();
            if (["admin", "librarian"].includes(role)) {
              await page
                .getByRole("button", { name: "Thêm tài liệu", exact: true })
                .click();
              await check(" editor");
              await page.locator("#closeEditor").click();
              await page
                .locator("#catalog")
                .getByRole("button", { name: "Ngừng cho mượn", exact: true })
                .first()
                .click();
              await check(" confirm");
              await page.locator("#confirmNo").click();
              await page.locator("#reportForm").selectOption("BM02");
              await page.locator("#previewReport").click();
              await expect(page.locator("#printArea table")).toBeVisible();
              await check(" report");
              if (width === 390 && factor === 1.5)
                await screenshot(
                  page,
                  path.join(artifacts, role + "-report-150.png"),
                  page.locator("#printArea"),
                );
              if (width === 390 && factor === 1.5) {
                await page.locator("#counter").click();
                await expect(
                  page.locator("#editorForm .select-value").first(),
                ).toBeVisible();
                await expect(
                  page.locator("#editorForm .select-value").first(),
                ).toContainText("Bạn đọc kiểm thử");
                await check(" counter long labels");
                await screenshot(
                  page,
                  path.join(artifacts, role + "-counter-150.png"),
                );
                await page.locator("#closeEditor").click();
                await page
                  .getByRole("button", {
                    name: "Xác minh bạn đọc",
                    exact: true,
                  })
                  .first()
                  .click();
                await check(" reader card editor");
                await page.locator("#closeEditor").click();
                await page
                  .getByRole("button", {
                    name: "Tìm và xác nhận bản",
                    exact: true,
                  })
                  .first()
                  .click();
                await check(" find copy long labels");
                await page.locator("#closeEditor").click();
              }
            }
          }
        }
        await zoom(page, 1);
        if (role !== "anonymous") {
          await page.locator("#logout").click();
          await expect(page.locator("#authSubmit")).toBeVisible();
          await expect(page.locator("#authSubmit")).toBeEnabled();
          await page.waitForLoadState("networkidle");
          const result = await fetch(
            "http://127.0.0.1:" + server.address().port + "/api/requests",
            { headers: { Host: new URL(base).host } },
          );
          assert.equal(result.status, 401);
        }
        await page.close();
        await browser.clearCookies();
      }
      const fallback = await browser.newPage();
      await fallback.goto(process.env.APP_ORIGIN_ALIASES);
      await expect(fallback.locator("#authSubmit")).toBeEnabled();
      await fallback.locator("#authEmail").fill("reader3@test.local");
      await fallback.locator("#authPassword").fill("Testing2026!");
      await fallback.locator("#authSubmit").click();
      await expect(fallback.locator("#currentUser")).toContainText(
        "Bạn đọc kiểm thử",
      );
      await fallback.locator("#logout").click();
      await expect(fallback.locator("#authSubmit")).toBeVisible();
      await expect(fallback.locator("#authSubmit")).toBeEnabled();
      await fallback.waitForLoadState("networkidle");
      await fallback.close();
      await fs.writeFile(
        path.join(artifacts, "results.json"),
        JSON.stringify(
          {
            capture,
            sizes,
            zoom: [1, 1.25, 1.5],
            cases: sizes.length * 3 * 4,
            failures: [...new Set(failures)],
            browserErrors,
            networkErrors,
          },
          null,
          2,
        ),
      );
      assert.deepEqual(browserErrors, []);
      assert.deepEqual(networkErrors, []);
      if (capture !== "before") assert.deepEqual([...new Set(failures)], []);
      console.log(
        `Layout ${capture}: ${sizes.length * 3 * 4} role/viewport/zoom cases; ${failures.length} layout findings; artifacts ${artifacts}`,
      );
    } finally {
      if (browser) await browser.close();
      if (server) await new Promise((resolve) => server.close(resolve));
      if (db) await db.end();
      await connection.query("DROP DATABASE ??", [name]); // Only the fresh test database above.
      await connection.end();
      await fs.rm(extension, { recursive: true, force: true });
    }
  },
);
