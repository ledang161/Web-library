const { test } = require("node:test");
const assert = require("node:assert/strict");
const mysql = require("mysql2/promise");
const { config, migrate } = require("../scripts/migrate");
test(
  "Library real MySQL API: eight steps, access, quota, renewals, reservations and incidents",
  { timeout: 120000 },
  async (t) => {
    const name = "uniborrow_test_library_" + Date.now();
    const c = await mysql.createConnection(config(null));
    let server, db;
    try {
      await c.query("CREATE DATABASE ??", [name]);
      await c.changeUser({ database: name });
      await migrate(c);
      process.env.DB_NAME = name;
      process.env.APP_ORIGIN = "";
      process.env.NODE_ENV = "test";
      ({ db } = require("../app"));
      server = await new Promise((r) => {
        const s = require("../app").app.listen(0, "127.0.0.1", () => r(s));
      });
      const base = "http://127.0.0.1:" + server.address().port;
      function client() {
        let cookie = "",
          csrf = "";
        return {
          async call(url, method = "GET", body, headers = {}) {
            const r = await fetch(base + url, {
              method,
              headers: {
                Cookie: cookie,
                "Content-Type": "application/json",
                Origin: base,
                "X-CSRF-Token": csrf,
                ...headers,
              },
              body: body === undefined ? undefined : JSON.stringify(body),
            });
            for (const h of r.headers.getSetCookie())
              if (h.startsWith("ub_session=")) cookie = h.split(";")[0];
            let data;
            try {
              data = await r.json();
            } catch {
              data = {};
            }
            if (data.csrfToken) csrf = data.csrfToken;
            return { status: r.status, data };
          },
        };
      }
      const admin = client(),
        reader = client(),
        other = client(),
        anonymous = client();
      let uid, oid, today, doc, copy, req, loan;
      async function fixtureLogin(cl, email) {
        const id = await require('./helpers/accounts').provisionAccount(c, {email});
        await cl.call('/api/auth/me');
        const r = await cl.call('/api/auth/login', 'POST', {email,password:'Testing2026!'});
        assert.equal(r.status, 200);
        return id;
      }
      const aid = await fixtureLogin(admin, "admin@test.local");
      await c.query("UPDATE users SET role='admin' WHERE id=?", [aid]);
      uid = await fixtureLogin(reader, "r@test.local");
      oid = await fixtureLogin(other, "o@test.local");
      today = (await reader.call("/api/auth/me")).data.today;
      const post = (url, data) => admin.call(url, "POST", data);
      const patch = (url, data) => admin.call(url, "PATCH", data);
      async function document(category = "specialist", n = 3) {
        const d = await post("/api/documents", {
          code: "D" + Date.now() + Math.random(),
          title: "Tài liệu thật dùng test",
          author: "Tác giả",
          category,
        });
        assert.equal(d.status, 201, JSON.stringify(d.data));
        const ids = [];
        for (let i = 0; i < n; i++) {
          const r = await post("/api/documents/" + d.data.id + "/copies", {
            accession: "B" + Math.random(),
            location: "A-01",
          });
          assert.equal(r.status, 201);
          ids.push(r.data.id);
        }
        return { id: d.data.id, copies: ids };
      }
      async function request(who, d, qty = 1) {
        const r = await who.call("/api/requests", "POST", {
          items: [{ document_id: d, quantity: qty }],
          agreement: true,
          note: "",
        });
        assert.equal(r.status, 201, JSON.stringify(r.data));
        return r.data.id;
      }
      async function findAndApprove(id, copyIds) {
        let all = (await admin.call("/api/requests")).data;
        const r = all.find((x) => x.id === id);
        assert.equal(
          (
            await patch("/api/requests/" + id + "/find", {
              assignments: r.items.map((x, i) => ({
                item_id: x.id,
                copy_id: copyIds[i],
                in_subject: false,
              })),
            })
          ).status,
          200,
        );
        assert.equal(
          (
            await patch("/api/requests/" + id + "/status", {
              status: "approved",
            })
          ).status,
          200,
        );
      }
      const checkout = (id) =>
        post("/api/requests/" + id + "/checkout", {
          card_presented: true,
          received_confirmed: true,
        });
      await t.test(
        "public signup removed, protected APIs, CSRF, removed APIs",
        async () => {
          assert.equal((await anonymous.call("/api/requests")).status, 401);
          assert.equal((await reader.call("/api/readers")).status, 403);
          assert.equal(
            (await reader.call("/api/documents", "POST", {})).status,
            403,
          );
          assert.equal(
            (
              await reader.call(
                "/api/requests",
                "POST",
                {},
                { "X-CSRF-Token": "" },
              )
            ).status,
            403,
          );
          assert.equal((await anonymous.call("/api/equipment")).status, 404);
          await anonymous.call("/api/auth/me");
          assert.equal(
            (
              await anonymous.call("/api/auth/register", "POST", {
                name: "x",
                email: "bad@test.local",
                password: "Testing2026!",
                role: "admin",
              })
            ).status,
            404,
          );
        },
      );
      await t.test(
        "reader/card verification and real catalogue copies",
        async () => {
          for (const id of [uid, oid])
            assert.equal(
              (
                await patch("/api/readers/" + id, {
                  reader_code: "R" + id,
                  reader_type: "student",
                  verified: true,
                  unit: "Khoa",
                  class_name: "Lớp",
                  card: {
                    code: "C" + id,
                    valid_from: today,
                    valid_until: "2099-12-31",
                    status: "active",
                  },
                })
              ).status,
              200,
            );
          const d = await document();
          doc = d.id;
          copy = d.copies;
          assert.equal(
            (await reader.call("/api/documents?q=Tác")).data.length,
            1,
          );
          req = await request(reader, doc);
          assert.equal((await other.call("/api/requests/" + req)).status, 404);
          await findAndApprove(req, [copy[0]]);
          assert.equal(
            (await reader.call("/api/requests/" + req + "/cancel", "POST", {}))
              .status,
            409,
          );
        },
      );
      await t.test(
        "checkout creates per-copy loan; duplicate checkout blocked; quota snapshot",
        async () => {
          assert.equal((await checkout(req)).status, 200);
          assert.equal((await checkout(req)).status, 409);
          loan = (await reader.call("/api/loans")).data[0];
          assert.equal(loan.max_renewals, 2);
          assert.ok(loan.due_date > today);
          assert.equal(
            (await other.call("/api/loans/" + loan.id + "/renew", "POST", {}))
              .status,
            404,
          );
        },
      );
      await t.test(
        "renewal requires staff, adds3 from previous due, blocks queue and exhausted",
        async () => {
          const r = await reader.call(
            "/api/loans/" + loan.id + "/renew",
            "POST",
            {},
          );
          assert.equal(r.status, 201);
          assert.equal(
            (
              await post("/api/renewals/" + r.data.id + "/process", {
                approve: true,
                card_presented: true,
              })
            ).status,
            200,
          );
          const next = (await reader.call("/api/loans")).data[0];
          assert.equal(next.renewal_count, 1);
          assert.equal(
            next.due_date,
            require("../lib/library-policy").addDays(loan.due_date, 3),
          );
          assert.equal(
            (
              await other.call("/api/reservations", "POST", {
                document_id: doc,
              })
            ).status,
            201,
          );
          const r2 = await reader.call(
            "/api/loans/" + loan.id + "/renew",
            "POST",
            {},
          );
          assert.equal(r2.status, 201);
          assert.equal(
            (
              await post("/api/renewals/" + r2.data.id + "/process", {
                approve: true,
                card_presented: true,
              })
            ).status,
            409,
          );
        },
      );
      await t.test(
        "receive then inspect then shelve; reservation receives copy; no repeat stock",
        async () => {
          assert.equal(
            (await post("/api/loans/" + loan.id + "/receive", {})).status,
            200,
          );
          assert.equal(
            (
              await post("/api/loans/" + loan.id + "/inspect", {
                condition: "normal",
              })
            ).status,
            200,
          );
          assert.equal(
            (
              await c.query("SELECT status FROM document_copies WHERE id=?", [
                copy[0],
              ])
            )[0][0].status,
            "awaiting_shelving",
          );
          assert.equal(
            (await post("/api/copies/" + copy[0] + "/shelve", {})).status,
            200,
          );
          assert.equal(
            (
              await c.query("SELECT status FROM document_copies WHERE id=?", [
                copy[0],
              ])
            )[0][0].status,
            "available",
          );
          assert.equal(
            (await post("/api/copies/" + copy[0] + "/shelve", {})).status,
            409,
          );
        },
      );
      await t.test(
        "cancel pending, reject, multiple requests cannot oversell copy",
        async () => {
          const q = await request(reader, doc);
          assert.equal(
            (await reader.call("/api/requests/" + q + "/cancel", "POST", {}))
              .status,
            200,
          );
          const reject = await request(reader, doc);
          assert.equal(
            (
              await patch("/api/requests/" + reject + "/status", {
                status: "rejected",
              })
            ).status,
            200,
          );
          const a = await request(reader, doc),
            b = await request(reader, doc);
          await findAndApprove(a, [copy[2]]);
          await findAndApprove(b, [copy[2]]);
          const results = await Promise.all([checkout(a), checkout(b)]);
          assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
        },
      );
      await t.test(
        "student quota across requests and rollback all item rows",
        async () => {
          const d = await document("general", 5);
          const a = await request(reader, d.id, 2),
            b = await request(reader, d.id, 2);
          await findAndApprove(a, d.copies.slice(0, 2));
          await findAndApprove(b, d.copies.slice(2, 4));
          const results = await Promise.all([checkout(a), checkout(b)]);
          assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
          assert.equal(
            (
              await c.query(
                "SELECT COUNT(*) n FROM loans l JOIN document_copies cp ON l.copy_id=cp.id WHERE cp.document_id=? AND l.closed_at IS NULL",
                [d.id],
              )
            )[0][0].n,
            2,
          );
        },
      );
      await t.test(
        "lost/damaged cannot become available; audited resolution required",
        async () => {
          const l = (await reader.call("/api/loans")).data.find(
            (x) => x.state === "borrowed",
          );
          assert.ok(l);
          assert.equal(
            (
              await post("/api/loans/" + l.id + "/incident", {
                kind: "lost",
                note: "Ghi nhận tại quầy",
              })
            ).status,
            201,
          );
          assert.equal(
            (await post("/api/copies/" + l.copy_id + "/shelve", {})).status,
            409,
          );
          const incidents = (await admin.call("/api/incidents")).data;
          const incident = incidents.find((i) => i.loan_id === l.id);
          assert.equal(
            (
              await post("/api/incidents/" + incident.id + "/resolve", {
                resolution: "Đã hoàn tất xử lý theo xác nhận CBTV",
                returned: false,
              })
            ).status,
            200,
          );
          assert.equal(
            (
              await c.query("SELECT status FROM document_copies WHERE id=?", [
                l.copy_id,
              ])
            )[0][0].status,
            "lost",
          );
          assert.equal(
            (
              await reader.call(
                "/api/copies/" + l.copy_id + "/recover",
                "POST",
                { condition_confirmed: true, note: "Không có quyền" },
              )
            ).status,
            403,
          );
          assert.equal(
            (
              await post("/api/copies/" + l.copy_id + "/recover", {
                condition_confirmed: false,
                note: "Chưa kiểm tra",
              })
            ).status,
            400,
          );
          assert.equal(
            (
              await post("/api/copies/" + l.copy_id + "/recover", {
                condition_confirmed: true,
                note: "Tìm lại, đã kiểm tra thực tế",
              })
            ).status,
            200,
          );
          assert.equal(
            (
              await c.query("SELECT status FROM document_copies WHERE id=?", [
                l.copy_id,
              ])
            )[0][0].status,
            "awaiting_shelving",
          );
          assert.equal(
            (
              await post("/api/copies/" + l.copy_id + "/recover", {
                condition_confirmed: true,
                note: "Xử lý lặp",
              })
            ).status,
            409,
          );
          assert.equal(
            (await post("/api/copies/" + l.copy_id + "/shelve", {})).status,
            200,
          );
        },
      );
      await t.test(
        "overdue notices and statistics count requests not detail rows",
        async () => {
          const l = (await reader.call("/api/loans")).data.find(
            (x) => x.state === "borrowed",
          );
          assert.ok(l);
          await c.query(
            "UPDATE loans SET checkout_date='2020-01-01',due_date='2020-01-15' WHERE id=?",
            [l.id],
          );
          const over = (await admin.call("/api/overdue")).data;
          assert.ok(over.some((x) => x.id === l.id));
          const r = await post("/api/notices", {
            user_id: uid,
            title: "Thông báo quá hạn",
            body: "Vui lòng trả sách tại quầy",
          });
          assert.equal(r.status, 201);
          assert.ok((await reader.call("/api/notices")).data.length);
          assert.equal((await other.call("/api/notices")).data.length, 0);
          const stats = (await admin.call("/api/stats")).data;
          assert.equal(
            stats.requests,
            (await c.query("SELECT COUNT(*) n FROM library_requests"))[0][0].n,
          );
        },
      );
      await t.test(
        "invalid cards, date types, unique reader/card IDs and multi-item rollback",
        async () => {
          const before = (
            await c.query(
              "SELECT reader_code FROM reader_profiles WHERE user_id=?",
              [uid],
            )
          )[0][0].reader_code;
          assert.equal(
            (
              await patch("/api/readers/" + uid, {
                reader_code: "R" + oid,
                reader_type: "faculty",
                verified: true,
              })
            ).status,
            409,
          );
          assert.equal(
            (
              await c.query(
                "SELECT reader_code FROM reader_profiles WHERE user_id=?",
                [uid],
              )
            )[0][0].reader_code,
            before,
          );
          assert.equal(
            (
              await reader.call("/api/requests", "POST", {
                items: [{ document_id: doc, quantity: 1.5 }],
                agreement: true,
              })
            ).status,
            400,
          );
          assert.equal(
            (
              await patch("/api/readers/" + uid, {
                reader_code: before,
                reader_type: "student",
                verified: true,
                card: {
                  code: "C" + uid,
                  valid_from: "2026-02-30",
                  valid_until: "2099-01-01",
                  status: "active",
                },
              })
            ).status,
            400,
          );
          const restricted = await document("reference_only", 1);
          assert.equal(
            (
              await reader.call("/api/requests", "POST", {
                items: [{ document_id: restricted.id, quantity: 1 }],
                agreement: true,
              })
            ).status,
            400,
          );
          const d = await document("textbook", 2),
            a = await request(other, d.id, 2);
          await findAndApprove(a, d.copies);
          await c.query(
            "UPDATE document_copies SET status='unavailable' WHERE id=?",
            [d.copies[1]],
          );
          assert.equal((await checkout(a)).status, 409);
          assert.equal(
            (
              await c.query("SELECT status FROM document_copies WHERE id=?", [
                d.copies[0],
              ])
            )[0][0].status,
            "available",
          );
          assert.equal(
            (
              await c.query("SELECT COUNT(*) n FROM loans WHERE user_id=?", [
                oid,
              ])
            )[0][0].n,
            0,
          );
          await c.query(
            "UPDATE library_cards SET status='blocked' WHERE user_id=?",
            [oid],
          );
          await c.query(
            "UPDATE document_copies SET status='available' WHERE id=?",
            [d.copies[1]],
          );
          assert.equal((await checkout(a)).status, 409);
          await c.query(
            "UPDATE library_cards SET status='active' WHERE user_id=?",
            [oid],
          );
        },
      );
      await t.test(
        "faculty outside/inside subject dates and librarian access separate from readers",
        async () => {
          await patch("/api/readers/" + oid, {
            reader_code: "R" + oid,
            reader_type: "faculty",
            verified: true,
          });
          const d = await document("textbook", 2),
            a = await request(other, d.id);
          await findAndApprove(a, [d.copies[0]]);
          assert.equal((await checkout(a)).status, 200);
          let l = (await other.call("/api/loans")).data[0];
          assert.equal(
            l.due_date,
            require("../lib/library-policy").addDays(today, 150),
          );
          const b = await request(other, d.id);
          const row = (await admin.call("/api/requests/" + b)).data;
          assert.equal(
            (
              await patch("/api/requests/" + b + "/find", {
                assignments: [
                  {
                    item_id: row.items[0].id,
                    copy_id: d.copies[1],
                    in_subject: true,
                  },
                ],
              })
            ).status,
            200,
          );
          await patch("/api/requests/" + b + "/status", { status: "approved" });
          assert.equal((await checkout(b)).status, 200);
          l = (await other.call("/api/loans")).data[0];
          assert.equal(l.due_date, null);
          assert.equal(
            (await other.call("/api/loans/" + l.id + "/renew", "POST", {}))
              .status,
            409,
          );
          assert.equal(
            (await patch("/api/users/" + oid + "/role", { role: "librarian" }))
              .status,
            200,
          );
          await other.call("/api/auth/me");
          assert.equal(
            (
              await other.call("/api/auth/login", "POST", {
                email: "o@test.local",
                password: "Testing2026!",
              })
            ).status,
            200,
          );
          assert.equal((await other.call("/api/readers")).status, 200);
          assert.equal(
            (
              await other.call("/api/users/" + uid + "/role", "PATCH", {
                role: "librarian",
              })
            ).status,
            403,
          );
        },
      );
      await t.test(
        "auth logout actually invalidates session; bad password rejected",
        async () => {
          const cl = client();
          await cl.call("/api/auth/me");
          assert.equal(
            (
              await cl.call("/api/auth/login", "POST", {
                email: "r@test.local",
                password: "wrong-password",
              })
            ).status,
            401,
          );
          assert.equal(
            (
              await cl.call("/api/auth/login", "POST", {
                email: "r@test.local",
                password: "Testing2026!",
              })
            ).status,
            200,
          );
          assert.equal(
            (await cl.call("/api/auth/logout", "POST", {})).status,
            200,
          );
          assert.equal((await cl.call("/api/loans")).status, 401);
        },
      );
      await t.test(
        "renewal overdue and exhausted fail, approve/cancel race has one winner",
        async () => {
          const d = await document("specialist", 3);
          const id = await request(reader, d.id);
          await findAndApprove(id, [d.copies[0]]);
          assert.equal((await checkout(id)).status, 200);
          const l = (await reader.call("/api/loans")).data.find(
            (l) => l.document_id === d.id,
          );
          await c.query("UPDATE loans SET renewal_count=2 WHERE id=?", [l.id]);
          assert.equal(
            (await reader.call("/api/loans/" + l.id + "/renew", "POST", {}))
              .status,
            409,
          );
          await c.query(
            "UPDATE loans SET renewal_count=0,checkout_date='2020-01-01',due_date='2020-01-10' WHERE id=?",
            [l.id],
          );
          assert.equal(
            (await reader.call("/api/loans/" + l.id + "/renew", "POST", {}))
              .status,
            409,
          );
          const q = await request(reader, d.id);
          const row = (await admin.call("/api/requests/" + q)).data;
          await patch("/api/requests/" + q + "/find", {
            assignments: [
              {
                item_id: row.items[0].id,
                copy_id: d.copies[1],
                in_subject: false,
              },
            ],
          });
          const results = await Promise.all([
            patch("/api/requests/" + q + "/status", { status: "approved" }),
            reader.call("/api/requests/" + q + "/cancel", "POST", {}),
          ]);
          assert.deepEqual(results.map((x) => x.status).sort(), [200, 409]);
        },
      );
      await t.test(
        "full library backup restores JSON and generated columns",
        async () => {
          const file = await require("../scripts/backup").backupAndVerify();
          assert.ok(file);
        },
      );
    } finally {
      if (server) await new Promise((r) => server.close(r));
      if (db) await db.end();
      await c.query("DROP DATABASE ??", [name]);
      await c.end();
    }
  },
);
