const express = require("express");
const S = require("../lib/library-service");
const { validDate, todayVietnam } = require("../lib/security");
module.exports = function ({ authenticated, csrf }) {
  const r = express.Router(),
    staff = (req, res, next) => {
      if (!req.user) throw S.fail(401, "Vui lòng đăng nhập.");
      if (!["admin", "librarian"].includes(req.user.role))
        throw S.fail(403, "Chỉ cán bộ thư viện được xử lý.");
      next();
    },
    reader = (req, res, next) => {
      if (!req.user) throw S.fail(401, "Vui lòng đăng nhập.");
      if (req.user.role !== "reader")
        throw S.fail(403, "Chỉ bạn đọc thực hiện thao tác này.");
      next();
    };
  const own = (req) => (req.user.role === "reader" ? req.user.id : null);
  const admin = (req, res, next) => {
    if (!req.user) throw S.fail(401, "Vui lòng đăng nhập.");
    if (req.user.role !== 'admin') throw S.fail(403, 'Chỉ Admin quản lý danh sách sinh viên.');
    next();
  };
  const mutation = (method, url, guard, fn, created = false) =>
    r[method](url, guard, csrf, async (req, res) => {
      const result = await fn(req);
      res
        .status(created ? 201 : 200)
        .json({ message: "Đã thực hiện thành công.", ...result });
    });
  const students = require('../lib/student-management');
  r.get('/students', admin, async (req, res) => res.json(await students.list(req.query)));
  mutation('patch', '/students/:id/status', admin,
    req => students.setStatus(req.params.id, req.user.id, req.body));
  const covers = require("../lib/cover-images");
  r.post(
    "/documents/:id/cover",
    staff,
    csrf,
    express.raw({ type: () => true, limit: "5mb" }),
    async (req, res) => {
      const id = S.id(req.params.id);
      if (req.query.rights_confirmed !== "true")
        throw S.fail(400, "Cần xác nhận quyền sử dụng ảnh.");
      const source = S.text(req.query.source, 500, true),
        alt = S.text(req.query.alt, 500);
      const kind = req.query.kind || "official";
      if (!["official", "illustration"].includes(kind))
        throw S.fail(400, "Loại ảnh không hợp lệ.");
      const uploaded = await covers.save(
        req.body,
        (req.get("Content-Type") || "").split(";")[0].toLowerCase(),
      );
      let old;
      try {
        old = await S.tx(async (c) => {
          const [[d]] = await c.query(
            "SELECT cover_image_path,title FROM documents WHERE id=? FOR UPDATE",
            [id],
          );
          if (!d) throw S.fail(404, "Không tìm thấy tài liệu.");
          await c.query(
            "UPDATE documents SET cover_image_path=?,cover_image_source=?,cover_image_alt=?,cover_image_kind=? WHERE id=?",
            [
              uploaded,
              source,
              alt ||
                (kind === "official"
                  ? "Bìa tài liệu: "
                  : "Ảnh minh họa cho: ") + d.title,
              kind,
              id,
            ],
          );
          await S.event(c, req.user.id, "cover_updated", {
            document_id: id,
            kind,
          });
          return d.cover_image_path;
        });
      } catch (e) {
        await covers.remove(uploaded);
        throw e;
      }
      await covers
        .remove(old)
        .catch(() => console.error("Không thể dọn ảnh bìa cũ."));
      res.json({ message: "Đã cập nhật ảnh bìa.", cover_image_path: uploaded });
    },
  );
  mutation("delete", "/documents/:id/cover", staff, async (req) => {
    const id = S.id(req.params.id);
    const old = await S.tx(async (c) => {
      const [[d]] = await c.query(
        "SELECT cover_image_path FROM documents WHERE id=? FOR UPDATE",
        [id],
      );
      if (!d) throw S.fail(404, "Không tìm thấy tài liệu.");
      await c.query(
        "UPDATE documents SET cover_image_path='',cover_image_source='',cover_image_alt='',cover_image_kind='illustration' WHERE id=?",
        [id],
      );
      await S.event(c, req.user.id, "cover_removed", { document_id: id });
      return d.cover_image_path;
    });
    await covers
      .remove(old)
      .catch(() => console.error("Không thể dọn ảnh bìa cũ."));
  });
  mutation("patch", "/documents/:id/cover", staff, (req) =>
    S.tx(async (c) => {
      const b = req.body || {};
      if (
        b.rights_confirmed !== true ||
        !["official", "illustration"].includes(b.kind)
      )
        throw S.fail(400, "Cần xác nhận loại ảnh và quyền sử dụng.");
      const id = S.id(req.params.id);
      const [[d]] = await c.query(
        "SELECT cover_image_path FROM documents WHERE id=? FOR UPDATE",
        [id],
      );
      if (!d) throw S.fail(404, "Không tìm thấy tài liệu.");
      if (!d.cover_image_path)
        throw S.fail(400, "Chưa có ảnh để cập nhật thông tin.");
      await c.query(
        "UPDATE documents SET cover_image_source=?,cover_image_alt=?,cover_image_kind=? WHERE id=?",
        [S.text(b.source, 500, true), S.text(b.alt, 500), b.kind, id],
      );
      await S.event(c, req.user.id, "cover_updated", {
        document_id: id,
        kind: b.kind,
      });
    }),
  );
  r.get("/documents", async (req, res) => {
    const searchText = (value) =>
      String(value)
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[đĐ]/g, "d")
        .toLowerCase();
    const q = searchText(S.text(req.query.q, 300));
    const [rows] = await S.db.query(
      `SELECT d.*,SUM(cp.status='available') available,COUNT(cp.id) total_copies,GROUP_CONCAT(cp.accession SEPARATOR ' ') copy_codes,(SELECT COUNT(*) FROM loans l JOIN document_copies lc ON lc.id=l.copy_id WHERE lc.document_id=d.id) use_count FROM documents d LEFT JOIN document_copies cp ON cp.document_id=d.id GROUP BY d.id ORDER BY d.id DESC`,
    );
    const list = rows
      .map((d) => ({ ...d, available: Number(d.available || 0) }))
      .filter(
        (d) =>
          (!q ||
            searchText(
              [
                d.title,
                d.author,
                d.isbn,
                d.issn,
                d.code,
                d.copy_codes,
                d.keywords,
                d.ddc,
                d.cutter,
                d.course_code,
              ].join(" "),
            ).includes(q)) &&
          (!req.query.category || d.category === req.query.category),
      );
    res.json(list);
  });
  r.get("/documents/:id", async (req, res) => {
    const [[d]] = await S.db.query("SELECT * FROM documents WHERE id=?", [
      S.id(req.params.id),
    ]);
    if (!d) throw S.fail(404, "Không tìm thấy tài liệu.");
    const [copies] = await S.db.query(
      "SELECT id,accession,location,status FROM document_copies WHERE document_id=? ORDER BY id",
      [d.id],
    );
    let borrowing_policy = null;
    if (req.user?.role === "reader") {
      const [[profile]] = await S.db.query(
        "SELECT reader_type,verified FROM reader_profiles WHERE user_id=?",
        [req.user.id],
      );
      if (profile && d.category !== "reference_only") {
        const p = require("../lib/library-policy").policy(
          profile.reader_type,
          d.category,
        );
        borrowing_policy = {
          ...p,
          group: profile.reader_type,
          verified: Boolean(profile.verified),
          subject_confirmation_required:
            profile.reader_type === "faculty" && d.category !== "general",
        };
      }
    }
    const [related] = await S.db.query(
      "SELECT id,title,author,category,cover_image_path,cover_image_kind,cover_image_alt FROM documents WHERE category=? AND id<>? AND active=TRUE ORDER BY added_at DESC LIMIT 4",
      [d.category, d.id],
    );
    res.json({ ...d, copies, borrowing_policy, related });
  });
  function documentData(b) {
    const result = {};
    for (const [k, max, required] of [
      ["code", 100, true],
      ["title", 300, true],
      ["author", 300, true],
      ["isbn", 30],
      ["issn", 30],
      ["keywords", 1000],
      ["publisher", 200],
      ["publication_place", 200],
      ["language", 100],
      ["format", 100],
      ["ddc", 100],
      ["cutter", 100],
      ["course_code", 100],
      ["description", 5000],
    ])
      result[k] = S.text(b[k], max, required);
    if (
      !["textbook", "specialist", "general", "reference_only"].includes(
        b.category,
      )
    )
      throw S.fail(400, "Loại tài liệu không hợp lệ.");
    result.category = b.category;
    result.publication_year =
      b.publication_year == null || b.publication_year === ""
        ? null
        : b.publication_year;
    if (
      result.publication_year !== null &&
      (!Number.isInteger(result.publication_year) ||
        result.publication_year < 1000 ||
        result.publication_year > 9999)
    )
      throw S.fail(400, "Năm xuất bản không hợp lệ.");
    result.active = b.active === undefined ? true : b.active;
    if (typeof result.active !== "boolean")
      throw S.fail(400, "Trạng thái không hợp lệ.");
    return result;
  }
  mutation(
    "post",
    "/documents",
    staff,
    async (req) =>
      S.tx(async (c) => {
        const [x] = await c.query("INSERT INTO documents SET ?", [
          documentData(req.body || {}),
        ]);
        await S.event(c, req.user.id, "document_created", {
          document_id: x.insertId,
        });
        return { id: x.insertId };
      }),
    true,
  );
  mutation("patch", "/documents/:id", staff, async (req) =>
    S.tx(async (c) => {
      const [x] = await c.query("UPDATE documents SET ? WHERE id=?", [
        documentData(req.body || {}),
        S.id(req.params.id),
      ]);
      if (!x.affectedRows) throw S.fail(404, "Không tìm thấy tài liệu.");
      await S.event(c, req.user.id, "document_updated", {
        document_id: Number(req.params.id),
      });
    }),
  );
  mutation("delete", "/documents/:id", staff, async (req) =>
    S.tx(async (c) => {
      const [x] = await c.query(
        "UPDATE documents SET active=FALSE WHERE id=?",
        [S.id(req.params.id)],
      );
      if (!x.affectedRows) throw S.fail(404, "Không tìm thấy tài liệu.");
      await S.event(c, req.user.id, "document_deactivated", {
        document_id: Number(req.params.id),
      });
    }),
  );
  mutation(
    "post",
    "/documents/:id/copies",
    staff,
    async (req) =>
      S.tx(async (c) => {
        const [x] = await c.query(
          "INSERT INTO document_copies(document_id,accession,location) VALUES(?,?,?)",
          [
            S.id(req.params.id),
            S.text(req.body.accession, 100, true),
            S.text(req.body.location, 200, true),
          ],
        );
        await S.event(c, req.user.id, "copy_created", { copy_id: x.insertId });
        return { id: x.insertId };
      }),
    true,
  );
  mutation("patch", "/copies/:id", staff, async (req) =>
    S.tx(async (c) => {
      const [[cp]] = await c.query(
        "SELECT * FROM document_copies WHERE id=? FOR UPDATE",
        [S.id(req.params.id)],
      );
      if (!cp) throw S.fail(404, "Không tìm thấy bản.");
      if (!["available", "unavailable"].includes(cp.status))
        throw S.fail(409, "Chỉ sửa bản chưa lưu thông/không giữ chỗ.");
      const b = req.body;
      if (!["available", "unavailable"].includes(b.status))
        throw S.fail(400, "Trạng thái không hợp lệ.");
      await c.query(
        "UPDATE document_copies SET accession=?,location=?,status=? WHERE id=?",
        [
          S.text(b.accession, 100, true),
          S.text(b.location, 200, true),
          b.status,
          cp.id,
        ],
      );
      await S.event(c, req.user.id, "copy_updated", { copy_id: cp.id });
    }),
  );
  r.get("/readers", staff, async (req, res) => {
    const [rows] = await S.db.query(
      "SELECT u.id,u.name,u.email,u.role,p.reader_code,p.reader_type,p.verified,p.unit,p.class_name,p.phone,p.subject,lc.id card_id,lc.code card_code,lc.valid_from,lc.valid_until,lc.status card_status FROM users u LEFT JOIN reader_profiles p ON p.user_id=u.id LEFT JOIN library_cards lc ON lc.user_id=u.id ORDER BY u.id",
    );
    res.json(rows);
  });
  r.get("/profile", authenticated, async (req, res) => {
    const [[p]] = await S.db.query(
      "SELECT * FROM reader_profiles WHERE user_id=?",
      [req.user.id],
    );
    const [[card]] = await S.db.query(
      "SELECT * FROM library_cards WHERE user_id=?",
      [req.user.id],
    );
    res.json({ profile: p || null, card: card || null });
  });
  mutation("patch", "/readers/:id", staff, async (req) =>
    S.tx(async (c) => {
      const user = S.id(req.params.id),
        b = req.body;
      await S.profile(c, user);
      const [[collision]] = await c.query(
        "SELECT user_id FROM reader_profiles WHERE reader_code=? AND user_id<>?",
        [b.reader_code, user],
      );
      if (collision) throw S.fail(409, "Mã bạn đọc đã được sử dụng.");
      if (b.card) {
        const [[duplicate]] = await c.query(
          "SELECT user_id FROM library_cards WHERE code=? AND user_id<>?",
          [b.card.code, user],
        );
        if (duplicate) throw S.fail(409, "Mã thẻ đã được sử dụng.");
      }
      if (
        !["student", "faculty", "researcher", "other"].includes(
          b.reader_type,
        ) ||
        typeof b.verified !== "boolean"
      )
        throw S.fail(400, "Nhóm/xác minh không hợp lệ.");
      await c.query(
        "INSERT INTO reader_profiles(user_id,reader_code,reader_type,verified,unit,class_name,phone,subject,verified_by) VALUES(?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE reader_code=VALUES(reader_code),reader_type=VALUES(reader_type),verified=VALUES(verified),unit=VALUES(unit),class_name=VALUES(class_name),phone=VALUES(phone),subject=VALUES(subject),verified_by=VALUES(verified_by)",
        [
          user,
          S.text(b.reader_code, 100, true),
          b.reader_type,
          b.verified,
          S.text(b.unit, 200),
          S.text(b.class_name, 100),
          S.text(b.phone, 30),
          S.text(b.subject, 200),
          req.user.id,
        ],
      );
      if (b.card) {
        const card = b.card;
        if (
          !validDate(card.valid_from) ||
          !validDate(card.valid_until) ||
          card.valid_until < card.valid_from ||
          !["active", "blocked"].includes(card.status)
        )
          throw S.fail(400, "Thẻ/ngày không hợp lệ.");
        await c.query(
          "INSERT INTO library_cards(user_id,code,valid_from,valid_until,status) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE code=VALUES(code),valid_from=VALUES(valid_from),valid_until=VALUES(valid_until),status=VALUES(status)",
          [
            user,
            S.text(card.code, 100, true),
            card.valid_from,
            card.valid_until,
            card.status,
          ],
        );
      }
      await S.event(c, req.user.id, "reader_verified", { user_id: user });
    }),
  );
  mutation("patch", "/users/:id/role", staff, async (req) => {
    if (req.user.role !== "admin")
      throw S.fail(403, "Chỉ quản trị viên cấp quyền CBTV.");
    const role = req.body.role;
    if (!["reader", "librarian"].includes(role))
      throw S.fail(
        400,
        "Chỉ cấp/thu quyền CBTV cho tài khoản không phải Admin.",
      );
    return S.tx(async (c) => {
      const [x] = await c.query(
        "UPDATE users SET role=? WHERE id=? AND role<>'admin'",
        [role, S.id(req.params.id)],
      );
      if (!x.affectedRows) throw S.fail(409, "Không đổi quyền Admin.");
      if (role === "reader")
        await c.query("INSERT IGNORE INTO reader_profiles(user_id) VALUES(?)", [
          Number(req.params.id),
        ]);
      await c.query("DELETE FROM sessions WHERE user_id=?", [
        Number(req.params.id),
      ]);
      await S.event(c, req.user.id, "role_changed", {
        user_id: Number(req.params.id),
        role,
      });
    });
  });
  r.get("/requests", authenticated, async (req, res) =>
    res.json(await S.requests(own(req))),
  );
  r.get("/requests/:id", authenticated, async (req, res) => {
    const rows = await S.requests(own(req));
    const r = rows.find((r) => r.id === S.id(req.params.id));
    if (!r) throw S.fail(404, "Không tìm thấy phiếu.");
    res.json(r);
  });
  mutation(
    "post",
    "/requests",
    reader,
    (req) => S.createRequest(req.user.id, req.user.id, req.body, "online"),
    true,
  );
  mutation(
    "post",
    "/counter-requests",
    staff,
    (req) =>
      S.createRequest(req.user.id, S.id(req.body.user_id), req.body, "counter"),
    true,
  );
  mutation("post", "/requests/:id/cancel", reader, (req) =>
    S.status(req.params.id, req.user.id, "cancelled", req.user.id),
  );
  mutation("patch", "/requests/:id/find", staff, (req) =>
    S.find(req.params.id, req.user.id, req.body),
  );
  mutation("patch", "/requests/:id/status", staff, (req) => {
    if (!["approved", "rejected"].includes(req.body.status))
      throw S.fail(400, "Chỉ duyệt hoặc từ chối.");
    return S.status(req.params.id, req.user.id, req.body.status);
  });
  mutation("post", "/requests/:id/checkout", staff, (req) =>
    S.checkout(req.params.id, req.user.id, req.body),
  );
  r.get("/loans", authenticated, async (req, res) =>
    res.json(await S.loans(own(req))),
  );
  r.get("/overdue", staff, async (req, res) =>
    res.json(await S.loans(null, true)),
  );
  mutation("post", "/loans/:id/receive", staff, (req) =>
    S.receive(req.params.id, req.user.id),
  );
  mutation("post", "/loans/:id/inspect", staff, (req) =>
    S.inspect(req.params.id, req.user.id, req.body),
  );
  mutation(
    "post",
    "/loans/:id/incident",
    staff,
    (req) =>
      S.tx(async (c) =>
        S.incident(
          c,
          await S.loanRow(c, req.params.id),
          req.user.id,
          req.body.kind,
          req.body.note,
        ),
      ),
    true,
  );
  mutation("post", "/copies/:id/shelve", staff, (req) =>
    S.shelve(req.params.id, req.user.id),
  );
  mutation("post", "/copies/:id/recover", staff, (req) =>
    S.tx(async (c) => {
      const [[copy]] = await c.query(
        "SELECT * FROM document_copies WHERE id=? FOR UPDATE",
        [S.id(req.params.id)],
      );
      if (!copy || !["lost", "damaged"].includes(copy.status))
        throw S.fail(409, "Bản không ở tình trạng mất/hỏng.");
      const [[open]] = await c.query(
        "SELECT COUNT(*) n FROM loans WHERE copy_id=? AND closed_at IS NULL",
        [copy.id],
      );
      if (open.n)
        throw S.fail(
          409,
          "Phải hoàn tất xử lý khoản mượn trước khi phục hồi bản.",
        );
      if (req.body.condition_confirmed !== true)
        throw S.fail(
          400,
          "Cần xác nhận đã tìm lại/sửa chữa và kiểm tra bản thực tế.",
        );
      const note = S.text(req.body.note, 2000, true);
      await c.query(
        "UPDATE document_copies SET status='awaiting_shelving' WHERE id=?",
        [copy.id],
      );
      await S.event(c, req.user.id, "copy_recovered", {
        copy_id: copy.id,
        note,
      });
    }),
  );
  mutation(
    "post",
    "/loans/:id/renew",
    reader,
    (req) => S.renewal(req.params.id, req.user.id),
    true,
  );
  r.get("/renewals", authenticated, async (req, res) => {
    const [rows] = await S.db.query(
      "SELECT rr.*,d.id document_id,d.title,d.category,d.cover_image_path,d.cover_image_kind,d.cover_image_alt,u.name reader_name FROM renewal_requests rr JOIN loans l ON l.id=rr.loan_id JOIN document_copies cp ON cp.id=l.copy_id JOIN documents d ON d.id=cp.document_id JOIN users u ON u.id=l.user_id " +
        (own(req) ? "WHERE l.user_id=?" : "") +
        " ORDER BY rr.id DESC",
      own(req) ? [req.user.id] : [],
    );
    res.json(rows);
  });
  mutation("post", "/renewals/:id/process", staff, (req) =>
    S.processRenewal(req.params.id, req.user.id, req.body),
  );
  r.get("/reservations", authenticated, async (req, res) => {
    const [rows] = await S.db.query(
      "SELECT r.*,d.title,d.category,d.cover_image_path,d.cover_image_kind,d.cover_image_alt,u.name reader_name,cp.accession FROM reservations r JOIN documents d ON d.id=r.document_id JOIN users u ON u.id=r.user_id LEFT JOIN document_copies cp ON cp.id=r.copy_id " +
        (own(req) ? "WHERE r.user_id=?" : "") +
        " ORDER BY r.id",
      own(req) ? [req.user.id] : [],
    );
    res.json(rows);
  });
  mutation(
    "post",
    "/reservations",
    reader,
    (req) => S.reserve(req.body.document_id, req.user.id),
    true,
  );
  mutation("post", "/reservations/:id/cancel", authenticated, (req) =>
    S.cancelReservation(req.params.id, req.user.id, own(req)),
  );
  r.get("/incidents", staff, async (req, res) => {
    const [rows] = await S.db.query(
      "SELECT i.*,d.id document_id,d.title,d.category,d.cover_image_path,d.cover_image_kind,d.cover_image_alt,cp.accession FROM incidents i JOIN loans l ON l.id=i.loan_id JOIN document_copies cp ON cp.id=l.copy_id JOIN documents d ON d.id=cp.document_id ORDER BY i.id DESC",
    );
    res.json(rows);
  });
  mutation("post", "/incidents/:id/resolve", staff, (req) =>
    S.resolveIncident(req.params.id, req.user.id, req.body),
  );
  r.get("/notices", authenticated, async (req, res) => {
    const [rows] = await S.db.query(
      "SELECT * FROM notices " +
        (own(req) ? "WHERE user_id=?" : "") +
        " ORDER BY id DESC",
      own(req) ? [req.user.id] : [],
    );
    res.json(rows);
  });
  mutation(
    "post",
    "/notices",
    staff,
    async (req) => {
      const user = S.id(req.body.user_id);
      return S.tx(async (c) => {
        const over = await S.loans(user, true, c);
        if (!over.length) throw S.fail(409, "Bạn đọc không có khoản quá hạn.");
        const [x] = await c.query(
          "INSERT INTO notices(user_id,title,body,due_response,snapshot,staff_id) VALUES(?,?,?,?,?,?)",
          [
            user,
            S.text(req.body.title, 300, true),
            S.text(req.body.body, 5000, true),
            require("../lib/library-policy").addDays(todayVietnam(), 3),
            JSON.stringify(over),
            req.user.id,
          ],
        );
        await S.event(c, req.user.id, "notice_published", {
          notice_id: x.insertId,
        });
        return { id: x.insertId };
      });
    },
    true,
  );
  r.get("/events", staff, async (req, res) => {
    const [rows] = await S.db.query(
      "SELECT e.*,u.name actor_name FROM loan_events e JOIN users u ON u.id=e.actor_id ORDER BY e.id DESC LIMIT 1000",
    );
    res.json(rows);
  });
  r.get("/stats", staff, async (req, res) => {
    const [[d]] = await S.db.query("SELECT COUNT(*) n FROM documents");
    const [[cp]] = await S.db.query("SELECT COUNT(*) n FROM document_copies");
    const [[rq]] = await S.db.query("SELECT COUNT(*) n FROM library_requests");
    const [[l]] = await S.db.query(
      "SELECT COUNT(*) n FROM loans WHERE closed_at IS NULL",
    );
    const [states] = await S.db.query(
      "SELECT status,COUNT(*) n FROM library_requests GROUP BY status",
    );
    res.json({
      documents: d.n,
      copies: cp.n,
      requests: rq.n,
      active_loans: l.n,
      overdue: (await S.loans(null, true)).length,
      ...(await require("../lib/library-presentation").dashboard()),
      ...Object.fromEntries(states.map((s) => [s.status, s.n])),
    });
  });
  return r;
};
