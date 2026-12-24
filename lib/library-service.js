const db = require("../database");
const { policy, checkQuota, addDays, renewalDue } = require("./library-policy");
const { todayVietnam, validDate } = require("./security");
const fail = (status, message) => Object.assign(new Error(message), { status });
const id = (v) => {
  const n = Number(v);
  if (
    !/^[1-9]\d*$/.test(String(v)) ||
    !Number.isSafeInteger(n) ||
    n > 2147483647
  )
    throw fail(400, "Mã không hợp lệ.");
  return n;
};
const text = (v, max = 1000, required = false) => {
  if (v === undefined && !required) return "";
  if (typeof v !== "string" || v.length > max || (required && !v.trim()))
    throw fail(400, "Thông tin bắt buộc hoặc độ dài không hợp lệ.");
  return v.trim();
};
async function tx(fn) {
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    await c.query(
      "SELECT version FROM schema_migrations WHERE version='002_library_physical' FOR UPDATE",
    );
    const r = await fn(c);
    await c.commit();
    return r;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}
async function event(
  c,
  actor,
  action,
  details = {},
  loan = null,
  request = null,
) {
  await c.query(
    "INSERT INTO loan_events(actor_id,action,details,loan_id,request_id) VALUES(?,?,?,?,?)",
    [actor, action, JSON.stringify(details), loan, request],
  );
}
async function profile(c, user, check = false) {
  const [[r]] = await c.query(
    "SELECT p.*,u.role FROM users u LEFT JOIN reader_profiles p ON p.user_id=u.id WHERE u.id=? FOR UPDATE",
    [user],
  );
  if (!r || r.role !== "reader") throw fail(400, "Bạn đọc không tồn tại.");
  if (check) {
    if (!(await require("./student-access").studentAllowed(c, {id: user, role: r.role}, true)))
      throw fail(403, "Sinh viên không thuộc danh sách hoạt động.");
    const [[card]] = await c.query(
      "SELECT * FROM library_cards WHERE user_id=?",
      [user],
    );
    const today = todayVietnam();
    if (
      !r.verified ||
      !card ||
      card.status !== "active" ||
      card.valid_from > today ||
      card.valid_until < today
    )
      throw fail(409, "Nhóm bạn đọc chưa được xác minh hoặc thẻ chưa hợp lệ.");
  }
  return r;
}
async function checkCard(c, user, actor, purpose, presented) {
  if (presented !== true)
    throw fail(400, "Cần xác nhận đã xuất trình và kiểm tra thẻ thực tế.");
  await profile(c, user, true);
  await c.query(
    "INSERT INTO card_checks(user_id,staff_id,purpose) VALUES(?,?,?)",
    [user, actor, purpose],
  );
}
async function requestRow(c, request, user) {
  const [[r]] = await c.query(
    "SELECT * FROM library_requests WHERE id=? FOR UPDATE",
    [id(request)],
  );
  if (!r || (user && r.user_id !== user))
    throw fail(404, "Không tìm thấy phiếu.");
  return r;
}
async function loanRow(c, loan, user) {
  const [[l]] = await c.query(
    "SELECT l.*,cp.document_id FROM loans l JOIN document_copies cp ON cp.id=l.copy_id WHERE l.id=? FOR UPDATE",
    [id(loan)],
  );
  if (!l || (user && l.user_id !== user))
    throw fail(404, "Không tìm thấy khoản mượn.");
  return l;
}
async function finishRequest(c, loan) {
  const [[x]] = await c.query(
    "SELECT request_id FROM library_request_items WHERE id=?",
    [loan.request_item_id],
  );
  const [[n]] = await c.query(
    "SELECT COUNT(*) n FROM loans l JOIN library_request_items i ON l.request_item_id=i.id WHERE i.request_id=? AND l.closed_at IS NULL",
    [x.request_id],
  );
  if (!n.n)
    await c.query("UPDATE library_requests SET status='returned' WHERE id=?", [
      x.request_id,
    ]);
}
async function allocate(c, document) {
  const [waiting] = await c.query(
    "SELECT * FROM reservations WHERE document_id=? AND status='waiting' ORDER BY id FOR UPDATE",
    [document],
  );
  const [copies] = await c.query(
    "SELECT id FROM document_copies WHERE document_id=? AND status='available' ORDER BY id FOR UPDATE",
    [document],
  );
  for (let i = 0; i < Math.min(waiting.length, copies.length); i++) {
    await c.query("UPDATE document_copies SET status='reserved' WHERE id=?", [
      copies[i].id,
    ]);
    await c.query(
      "UPDATE reservations SET status='ready',copy_id=? WHERE id=?",
      [copies[i].id, waiting[i].id],
    );
  }
}
async function requests(user) {
  const [rs] = await db.query(
    "SELECT r.*,u.name reader_name,u.email,p.reader_code,p.reader_type,p.unit,p.class_name,p.phone FROM library_requests r JOIN users u ON u.id=r.user_id LEFT JOIN reader_profiles p ON p.user_id=u.id " +
      (user ? "WHERE r.user_id=?" : "") +
      " ORDER BY r.id DESC",
    user ? [user] : [],
  );
  const [items] = await db.query(
    "SELECT i.*,d.title,d.author,d.isbn,d.issn,d.publication_place,d.publisher,d.publication_year,d.ddc,d.cutter,cp.accession,cp.location FROM library_request_items i JOIN documents d ON d.id=i.document_id LEFT JOIN document_copies cp ON cp.id=i.copy_id " +
      (user
        ? "JOIN library_requests r ON r.id=i.request_id WHERE r.user_id=?"
        : ""),
    user ? [user] : [],
  );
  return rs.map((r) => ({
    ...r,
    items: items.filter((i) => i.request_id === r.id),
  }));
}
async function loans(user, overdue = false, connection = db) {
  const [rows] = await connection.query(
    `SELECT l.*,cp.accession,cp.location,cp.document_id,cp.status copy_status,d.title,d.category,d.publisher,d.publication_year,d.cover_image_path,d.cover_image_kind,d.cover_image_alt,u.name reader_name,u.email,p.reader_code,p.unit,p.class_name FROM loans l JOIN document_copies cp ON cp.id=l.copy_id JOIN documents d ON d.id=cp.document_id JOIN users u ON u.id=l.user_id LEFT JOIN reader_profiles p ON p.user_id=u.id WHERE 1=1 ${user ? "AND l.user_id=?" : ""} ${overdue ? "AND l.closed_at IS NULL AND l.due_date<?" : ""} ORDER BY l.id DESC`,
    [...(user ? [user] : []), ...(overdue ? [todayVietnam()] : [])],
  );
  return rows.map((r) => {
    const snapshot =
      typeof r.policy_json === "string"
        ? JSON.parse(r.policy_json)
        : r.policy_json;
    return {
      ...r,
      title: snapshot.title || r.title,
      publisher: snapshot.publisher ?? r.publisher,
      publication_year: snapshot.publication_year ?? r.publication_year,
      overdue: !r.closed_at && r.due_date && r.due_date < todayVietnam(),
    };
  });
}
async function createRequest(actor, user, body, source) {
  if (body.agreement !== true)
    throw fail(400, "Cần đồng ý cam kết sử dụng tài liệu.");
  if (
    !Array.isArray(body.items) ||
    !body.items.length ||
    body.items.length > 30
  )
    throw fail(400, "Phiếu cần 1–30 loại tài liệu.");
  let total = 0;
  const items = body.items.map((x) => {
    if (typeof x.quantity !== "number" || !Number.isInteger(x.quantity))
      throw fail(400, "Số bản phải là số nguyên dương.");
    const q = id(x.quantity);
    total += q;
    return { document_id: id(x.document_id), quantity: q };
  });
  if (total > 30) throw fail(400, "Một phiếu tối đa 30 bản.");
  return tx(async (c) => {
    await profile(c, user, true);
    for (const x of items) {
      const [[d]] = await c.query("SELECT * FROM documents WHERE id=?", [
        x.document_id,
      ]);
      if (!d || !d.active || d.category === "reference_only")
        throw fail(400, "Tài liệu không cho mượn về nhà.");
    }
    const [r] = await c.query(
      "INSERT INTO library_requests(user_id,source,note,agreement,created_by) VALUES(?,?,?,?,?)",
      [user, source, text(body.note, 2000), true, actor],
    );
    for (const x of items)
      for (let n = 0; n < x.quantity; n++)
        await c.query(
          "INSERT INTO library_request_items(request_id,document_id) VALUES(?,?)",
          [r.insertId, x.document_id],
        );
    await event(c, actor, "request_created", {}, null, r.insertId);
    return { id: r.insertId };
  });
}
async function find(request, actor, body) {
  return tx(async (c) => {
    const r = await requestRow(c, request);
    if (!["pending", "approved"].includes(r.status))
      throw fail(409, "Phiếu không còn ở bước tìm kho.");
    if (!Array.isArray(body.assignments) || !body.assignments.length)
      throw fail(400, "Cần chọn bản tài liệu thực tế.");
    const used = new Set();
    for (const a of body.assignments) {
      const [[i]] = await c.query(
        "SELECT * FROM library_request_items WHERE id=? AND request_id=?",
        [id(a.item_id), r.id],
      );
      const [[cp]] = await c.query(
        "SELECT * FROM document_copies WHERE id=? FOR UPDATE",
        [id(a.copy_id)],
      );
      if (
        !i ||
        !cp ||
        cp.document_id !== i.document_id ||
        !["available", "reserved"].includes(cp.status) ||
        used.has(cp.id)
      )
        throw fail(409, "Bản chọn không đúng tài liệu hoặc không sẵn sàng.");
      used.add(cp.id);
      if (typeof a.in_subject !== "boolean")
        throw fail(400, "CBTV phải xác nhận thuộc bộ môn hay không.");
      if (cp.status === "reserved") {
        const [[reservation]] = await c.query(
          "SELECT id FROM reservations WHERE copy_id=? AND user_id=? AND status='ready'",
          [cp.id, r.user_id],
        );
        if (!reservation)
          throw fail(409, "Bản dành cho bạn đọc đặt trước khác.");
      }
      await c.query(
        "UPDATE library_request_items SET copy_id=?,in_subject=?,found_by=?,found_at=NOW() WHERE id=?",
        [cp.id, a.in_subject, actor, i.id],
      );
    }
    const [all] = await c.query(
      "SELECT copy_id FROM library_request_items WHERE request_id=? AND copy_id IS NOT NULL",
      [r.id],
    );
    if (new Set(all.map((x) => x.copy_id)).size !== all.length)
      throw fail(400, "Không chọn trùng bản vật lý trong phiếu.");
    await event(
      c,
      actor,
      "copies_found",
      { assignments: body.assignments },
      null,
      r.id,
    );
  });
}
async function status(request, actor, next, user) {
  return tx(async (c) => {
    const r = await requestRow(c, request, user);
    if (
      r.status !== "pending" ||
      !["approved", "rejected", "cancelled"].includes(next)
    )
      throw fail(409, "Trạng thái phiếu không phù hợp.");
    if (next === "approved") {
      const [[n]] = await c.query(
        "SELECT COUNT(*) n FROM library_request_items WHERE request_id=? AND copy_id IS NULL",
        [r.id],
      );
      if (n.n)
        throw fail(
          409,
          "Cần tìm và xác nhận toàn bộ bản tài liệu trước khi duyệt.",
        );
    }
    await c.query("UPDATE library_requests SET status=? WHERE id=?", [
      next,
      r.id,
    ]);
    await event(c, actor, next, {}, null, r.id);
  });
}
async function checkout(request, actor, body) {
  return tx(async (c) => {
    const r = await requestRow(c, request);
    if (r.status !== "approved")
      throw fail(409, "Chỉ cho mượn phiếu đã duyệt.");
    const p = await profile(c, r.user_id, true);
    await checkCard(c, r.user_id, actor, "checkout", body.card_presented);
    if (body.received_confirmed !== true)
      throw fail(
        400,
        "Cần xác nhận bạn đọc đã kiểm tra/nhận sách và nhận lại thẻ.",
      );
    const [items] = await c.query(
      "SELECT i.*,d.category,d.active,d.title,d.author,d.isbn,d.publisher,d.publication_year FROM library_request_items i JOIN documents d ON d.id=i.document_id WHERE request_id=? ORDER BY i.document_id,i.copy_id",
      [r.id],
    );
    const [active] = await c.query(
      "SELECT JSON_UNQUOTE(JSON_EXTRACT(policy_json,'$.category')) category,COUNT(*) n FROM loans WHERE user_id=? AND closed_at IS NULL GROUP BY category",
      [r.user_id],
    );
    const counts = Object.fromEntries(
      active.map((x) => [x.category, Number(x.n)]),
    );
    for (const i of items) counts[i.category] = (counts[i.category] || 0) + 1;
    checkQuota(p.reader_type, counts);
    for (const i of items) {
      const rule = policy(p.reader_type, i.category, Boolean(i.in_subject));
      const [[cp]] = await c.query(
        "SELECT * FROM document_copies WHERE id=? FOR UPDATE",
        [i.copy_id],
      );
      if (!i.active || !cp || !["available", "reserved"].includes(cp.status))
        throw fail(
          409,
          "Một bản không còn sẵn sàng. Toàn bộ lần giao được hoàn tác.",
        );
      await allocate(c, cp.document_id);
      const [[current]] = await c.query(
        "SELECT status FROM document_copies WHERE id=?",
        [cp.id],
      );
      if (current.status === "reserved") {
        const [[held]] = await c.query(
          "SELECT id FROM reservations WHERE copy_id=? AND user_id=? AND status='ready'",
          [cp.id, r.user_id],
        );
        if (!held) throw fail(409, "Bản đang dành cho bạn đọc đặt trước.");
        await c.query("UPDATE reservations SET status='fulfilled' WHERE id=?", [
          held.id,
        ]);
      }
      const due =
        rule.days === null ? null : addDays(todayVietnam(), rule.days);
      const [l] = await c.query(
        "INSERT INTO loans(request_item_id,user_id,copy_id,checkout_date,due_date,max_renewals,policy_json,staff_id) VALUES(?,?,?,?,?,?,?,?)",
        [
          i.id,
          r.user_id,
          cp.id,
          todayVietnam(),
          due,
          rule.renewals,
          JSON.stringify({
            group: p.reader_type,
            category: i.category,
            title: i.title,
            author: i.author,
            isbn: i.isbn,
            publisher: i.publisher,
            publication_year: i.publication_year,
            in_subject: Boolean(i.in_subject),
            ...rule,
          }),
          actor,
        ],
      );
      await c.query("UPDATE document_copies SET status='borrowed' WHERE id=?", [
        cp.id,
      ]);
      await event(
        c,
        actor,
        "checkout",
        { due_date: due, received_confirmed: true, card_returned: true },
        l.insertId,
        r.id,
      );
    }
    await c.query("UPDATE library_requests SET status='borrowed' WHERE id=?", [
      r.id,
    ]);
  });
}
async function receive(loan, actor) {
  return tx(async (c) => {
    const l = await loanRow(c, loan);
    if (l.state !== "borrowed")
      throw fail(409, "Khoản mượn không ở trạng thái nhận trả.");
    await c.query(
      "UPDATE loans SET state='received',received_at=NOW() WHERE id=?",
      [l.id],
    );
    await event(c, actor, "received", {}, l.id);
  });
}
async function incident(c, l, actor, kind, note) {
  if (
    !["borrowed", "received"].includes(l.state) ||
    !["lost", "damaged"].includes(kind)
  )
    throw fail(409, "Không thể mở sự việc này.");
  const [r] = await c.query(
    "INSERT INTO incidents(loan_id,kind,note,staff_id) VALUES(?,?,?,?)",
    [l.id, kind, text(note, 2000, true), actor],
  );
  await c.query("UPDATE loans SET state='incident' WHERE id=?", [l.id]);
  await c.query("UPDATE document_copies SET status=? WHERE id=?", [
    kind,
    l.copy_id,
  ]);
  await event(c, actor, kind, { note }, l.id);
  return { id: r.insertId };
}
async function inspect(loan, actor, body) {
  return tx(async (c) => {
    const l = await loanRow(c, loan);
    if (l.state !== "received")
      throw fail(409, "Cần tiếp nhận bản trả trước kiểm tra.");
    if (body.condition === "damaged")
      return incident(c, l, actor, "damaged", body.note);
    if (body.condition !== "normal")
      throw fail(400, "Tình trạng kiểm tra không hợp lệ.");
    await c.query(
      "UPDATE loans SET state='closed',closed_at=NOW() WHERE id=?",
      [l.id],
    );
    await c.query(
      "UPDATE document_copies SET status='awaiting_shelving' WHERE id=?",
      [l.copy_id],
    );
    await finishRequest(c, l);
    await event(c, actor, "inspected_normal", {}, l.id);
  });
}
async function shelve(copy, actor) {
  return tx(async (c) => {
    const [[cp]] = await c.query(
      "SELECT * FROM document_copies WHERE id=? FOR UPDATE",
      [id(copy)],
    );
    if (!cp || cp.status !== "awaiting_shelving")
      throw fail(409, "Bản không chờ xếp giá.");
    await c.query("UPDATE document_copies SET status='available' WHERE id=?", [
      cp.id,
    ]);
    await allocate(c, cp.document_id);
    await event(c, actor, "shelved", { copy_id: cp.id, location: cp.location });
  });
}
async function renewal(loan, user) {
  return tx(async (c) => {
    const l = await loanRow(c, loan, user);
    if (l.state !== "borrowed")
      throw fail(409, "Khoản mượn không thể gia hạn.");
    renewalDue(l, todayVietnam(), 1, false);
    const [r] = await c.query(
      "INSERT INTO renewal_requests(loan_id,requested_by) VALUES(?,?)",
      [l.id, user],
    );
    return { id: r.insertId };
  });
}
async function processRenewal(request, actor, body) {
  return tx(async (c) => {
    const [[r]] = await c.query(
      "SELECT * FROM renewal_requests WHERE id=? FOR UPDATE",
      [id(request)],
    );
    if (!r || r.status !== "pending")
      throw fail(409, "Yêu cầu gia hạn đã xử lý hoặc không tồn tại.");
    if (typeof body.approve !== "boolean")
      throw fail(400, "Kết quả phải là đồng ý/từ chối.");
    const l = await loanRow(c, r.loan_id);
    if (!body.approve) {
      await c.query(
        "UPDATE renewal_requests SET status='rejected',reason=?,staff_id=?,processed_at=NOW() WHERE id=?",
        [text(body.reason, 1000, true), actor, r.id],
      );
      await event(c, actor, "renewal_rejected", { reason: body.reason }, l.id);
      return;
    }
    await checkCard(c, l.user_id, actor, "renewal", body.card_presented);
    if (l.state !== "borrowed")
      throw fail(409, "Khoản mượn đã đổi trạng thái.");
    const [[available]] = await c.query(
      "SELECT COUNT(*) n FROM document_copies cp JOIN documents d ON d.id=cp.document_id WHERE cp.document_id=? AND cp.status='available' AND d.active=TRUE",
      [l.document_id],
    );
    const [[reserved]] = await c.query(
      "SELECT COUNT(*) n FROM reservations WHERE document_id=? AND status IN('waiting','ready')",
      [l.document_id],
    );
    const due = renewalDue(l, todayVietnam(), available.n, reserved.n > 0);
    await c.query(
      "UPDATE loans SET due_date=?,renewal_count=renewal_count+1 WHERE id=?",
      [due, l.id],
    );
    await c.query(
      "UPDATE renewal_requests SET status='approved',old_due=?,new_due=?,staff_id=?,processed_at=NOW() WHERE id=?",
      [l.due_date, due, actor, r.id],
    );
    await event(
      c,
      actor,
      "renewed",
      { old_due: l.due_date, new_due: due },
      l.id,
    );
  });
}
async function reserve(document, user) {
  return tx(async (c) => {
    await profile(c, user, true);
    const [[d]] = await c.query(
      "SELECT * FROM documents WHERE id=? FOR UPDATE",
      [id(document)],
    );
    if (!d || !d.active || d.category === "reference_only")
      throw fail(400, "Không thể đặt trước tài liệu.");
    const [r] = await c.query(
      "INSERT INTO reservations(user_id,document_id) VALUES(?,?)",
      [user, d.id],
    );
    await allocate(c, d.id);
    return { id: r.insertId };
  });
}
async function cancelReservation(reservation, actor, user) {
  return tx(async (c) => {
    const [[r]] = await c.query(
      "SELECT * FROM reservations WHERE id=? FOR UPDATE",
      [id(reservation)],
    );
    if (!r || (user && user !== r.user_id))
      throw fail(404, "Không tìm thấy đặt trước.");
    if (!["waiting", "ready"].includes(r.status))
      throw fail(409, "Lượt đặt trước đã kết thúc.");
    await c.query("UPDATE reservations SET status='cancelled' WHERE id=?", [
      r.id,
    ]);
    if (r.copy_id)
      await c.query(
        "UPDATE document_copies SET status='available' WHERE id=? AND status='reserved'",
        [r.copy_id],
      );
    await allocate(c, r.document_id);
    await event(c, actor, "reservation_cancelled", { reservation_id: r.id });
  });
}
async function resolveIncident(incidentId, actor, body) {
  return tx(async (c) => {
    const [[i]] = await c.query(
      "SELECT * FROM incidents WHERE id=? FOR UPDATE",
      [id(incidentId)],
    );
    if (!i || i.status !== "open") throw fail(409, "Sự việc không còn mở.");
    if (typeof body.returned !== "boolean")
      throw fail(400, "Cần xác nhận tài liệu đã thu hồi hay còn mất.");
    const resolution = text(body.resolution, 2000, true),
      l = await loanRow(c, i.loan_id);
    await c.query(
      "UPDATE incidents SET status='resolved',resolution=?,resolved_at=NOW() WHERE id=?",
      [resolution, i.id],
    );
    await c.query(
      "UPDATE loans SET state='closed',closed_at=NOW() WHERE id=?",
      [l.id],
    );
    await c.query("UPDATE document_copies SET status=? WHERE id=?", [
      body.returned ? "awaiting_shelving" : i.kind,
      l.copy_id,
    ]);
    await finishRequest(c, l);
    await event(
      c,
      actor,
      "incident_resolved",
      { resolution, returned: body.returned },
      l.id,
    );
  });
}
module.exports = {
  db,
  id,
  text,
  fail,
  tx,
  event,
  profile,
  requests,
  loans,
  createRequest,
  find,
  status,
  checkout,
  receive,
  inspect,
  shelve,
  renewal,
  processRenewal,
  reserve,
  cancelReservation,
  resolveIncident,
  incident,
  loanRow,
};
