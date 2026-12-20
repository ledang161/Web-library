const express = require("express");
const path = require("node:path");
const db = require("./database");
const { allowedRequestOrigin, serverConfig } = require("./lib/runtime-config");
const {
  token,
  digest,
  equal,
  hashPassword,
  verifyPassword,
  todayVietnam,
  validDate,
} = require("./lib/security");
const app = express();
if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https://covers.openlibrary.org https://archive.org https://*.archive.org; frame-ancestors 'none'; form-action 'self'; base-uri 'self'",
  });
  next();
});
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/media/covers", (req, res, next) => {
  if (!/^\/[a-f0-9-]{36}\.webp$/.test(req.path))
    return res.status(404).json({ message: "Không tìm thấy ảnh bìa." });
  return express.static(require("./lib/cover-images").directory(), {
    dotfiles: "deny",
    maxAge: "1d",
    fallthrough: false,
  })(req, res, next);
});

const fail = (status, message) => Object.assign(new Error(message), { status });
const positive = (value) =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value > 0 &&
  value <= 2147483647;
function id(value) {
  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value) ||
    !positive(Number(value))
  )
    throw fail(400, "Mã không hợp lệ.");
  return Number(value);
}
function text(value, name, max, required = true) {
  if (value === undefined && !required) return "";
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim())
  )
    throw fail(400, `${name} không hợp lệ (tối đa ${max} ký tự).`);
  return value.trim();
}
function account(body, register) {
  const email = text(body.email, "Email", 100).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw fail(400, "Email không hợp lệ.");
  if (
    typeof body.password !== "string" ||
    body.password.length > 128 ||
    body.password.length < (register ? 8 : 1)
  )
    throw fail(400, "Mật khẩu phải có 8–128 ký tự khi đăng ký.");
  return {
    email,
    password: body.password,
    ...(register ? { name: text(body.name, "Họ tên", 100) } : {}),
  };
}
async function transaction(work) {
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const result = await work(c);
    await c.commit();
    return result;
  } catch (error) {
    await c.rollback();
    throw error;
  } finally {
    c.release();
  }
}
const userInfo = (row) =>
  row ? { id: row.id, name: row.name, email: row.email, role: row.role } : null;
function cookie(res, value, expired = false) {
  res.cookie("ub_session", value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: expired ? 0 : 8 * 60 * 60 * 1000,
  });
}
async function newSession(req, res, userId = null) {
  await db.query("DELETE FROM sessions WHERE expires_at<=UTC_TIMESTAMP()");
  const raw = token();
  const session = { sid: digest(raw), csrf: token(), user_id: userId };
  await db.query(
    "INSERT INTO sessions(sid,user_id,csrf,expires_at) VALUES (?,?,?,DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))",
    [session.sid, userId, session.csrf],
  );
  if (req.session)
    await db.query("DELETE FROM sessions WHERE sid=?", [req.session.sid]);
  req.session = session;
  cookie(res, raw);
}
app.use(["/api", "/admin"], async (req, res, next) => {
  res.set("Cache-Control", "no-store");
  const raw = (req.headers.cookie || "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("ub_session="))
    ?.slice(11);
  if (raw && /^[a-f0-9]{64}$/.test(raw)) {
    const [rows] = await db.query(
      `SELECT s.sid,s.csrf,s.user_id,u.id,u.name,u.email,u.role FROM sessions s
            LEFT JOIN users u ON s.user_id=u.id WHERE s.sid=? AND s.expires_at>UTC_TIMESTAMP()`,
      [digest(raw)],
    );
    if (rows.length) {
      req.session = rows[0];
      req.user = rows[0].id ? userInfo(rows[0]) : null;
    }
  }
  next();
});
const authenticated = (req, res, next) => {
  if (!req.user) throw fail(401, "Vui lòng đăng nhập.");
  next();
};
const role = (name) => (req, res, next) => {
  if (!req.user) throw fail(401, "Vui lòng đăng nhập.");
  if (req.user.role !== name)
    throw fail(403, "Bạn không có quyền thực hiện thao tác này.");
  next();
};
function csrf(req, res, next) {
  const origin = `${req.protocol}://${req.get("host")}`;
  if (
    !allowedRequestOrigin(origin) ||
    (req.get("Origin") && req.get("Origin") !== origin) ||
    !req.session ||
    !equal(req.get("X-CSRF-Token"), req.session.csrf)
  )
    throw fail(403, "Phiên xác nhận không hợp lệ. Vui lòng tải lại trang.");
  next();
}

// shortcut: per-process throttling; use a shared limiter before running several server processes.
const attempts = new Map();
function loginLimit(req, res, next) {
  const now = Date.now();
  for (const [key, value] of attempts)
    if (value.until < now) attempts.delete(key);
  if (attempts.size > 10000) throw fail(429, "Vui lòng thử lại sau.");
  const key = req.ip;
  const entry = attempts.get(key) || { count: 0, until: now + 15 * 60 * 1000 };
  if (++entry.count > (process.env.NODE_ENV === "test" ? 200 : 30))
    throw fail(
      429,
      "Quá nhiều lần đăng nhập/đăng ký. Vui lòng thử lại sau 15 phút.",
    );
  attempts.set(key, entry);
  next();
}
app.get("/", (req, res) =>
  res.sendFile(path.join(__dirname, "views/index.html")),
);
app.get("/login", (req, res) =>
  res.sendFile(path.join(__dirname, "views/index.html")),
);
app.get(
  "/admin",
  (req, res, next) => {
    if (!req.user) throw fail(401, "Vui lòng đăng nhập.");
    if (!["admin", "librarian"].includes(req.user.role))
      throw fail(403, "Chỉ cán bộ thư viện.");
    next();
  },
  (req, res) => res.sendFile(path.join(__dirname, "views/admin.html")),
);
app.get("/api/auth/me", async (req, res) => {
  if (!req.session) await newSession(req, res);
  res.json({
    user: req.user || null,
    csrfToken: req.session.csrf,
    today: todayVietnam(),
  });
});
app.post("/api/auth/register", csrf, loginLimit, async (req, res) => {
  const body = req.body || {};
  if (body.role !== undefined && body.role !== "reader")
    throw fail(403, "Đăng ký công khai chỉ dành cho bạn đọc.");
  const data = account(body, true);
  const password = await hashPassword(data.password);
  let result;
  try {
    [result] = await db.query(
      "INSERT INTO users(name,email,password,role) VALUES (?,?,?,'reader')",
      [data.name, data.email, password],
    );
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY")
      throw fail(409, "Email đã được đăng ký.");
    throw error;
  }
  await db.query("INSERT INTO reader_profiles(user_id) VALUES(?)", [
    result.insertId,
  ]);
  await newSession(req, res, result.insertId);
  res.status(201).json({
    message: "Đăng ký thành công.",
    user: {
      id: result.insertId,
      name: data.name,
      email: data.email,
      role: "reader",
    },
    csrfToken: req.session.csrf,
  });
});
app.post("/api/auth/login", csrf, loginLimit, async (req, res) => {
  const data = account(req.body || {}, false);
  const [rows] = await db.query(
    "SELECT id,name,email,password,role FROM users WHERE email=?",
    [data.email],
  );
  const user = rows[0];
  if (!user || !(await verifyPassword(data.password, user.password)))
    throw fail(401, "Email hoặc mật khẩu không đúng.");
  if (!user.password.startsWith("scrypt$"))
    await db.query("UPDATE users SET password=? WHERE id=? AND password=?", [
      await hashPassword(data.password),
      user.id,
      user.password,
    ]);
  await newSession(req, res, user.id);
  res.json({
    message: "Đăng nhập thành công.",
    user: userInfo(user),
    csrfToken: req.session.csrf,
  });
});
app.post("/api/auth/logout", authenticated, csrf, async (req, res) => {
  await db.query("DELETE FROM sessions WHERE sid=?", [req.session.sid]);
  cookie(res, "", true);
  res.json({ message: "Đã đăng xuất." });
});

app.use("/api", require("./routes/library")({ authenticated, csrf }));
app.use("/api", (req, res) =>
  res.status(404).json({ message: "API không tồn tại." }),
);
app.use((error, req, res, next) => {
  const status =
    error.code === "ER_DUP_ENTRY"
      ? 409
      : error.code === "ER_NO_REFERENCED_ROW_2"
        ? 400
        : error.status || (error.type === "entity.parse.failed" ? 400 : 500);
  if (status >= 500)
    console.error("UniBorrow error:", error.code || error.name);
  res.status(status).json({
    message:
      status >= 500
        ? "Không thể xử lý yêu cầu. Vui lòng thử lại."
        : error.type === "entity.too.large"
          ? req.path.endsWith("/cover")
            ? "Ảnh bìa tối đa 5 MB."
            : "Nội dung gửi lên vượt quá giới hạn cho phép."
          : error.type === "entity.parse.failed"
            ? "Nội dung biểu mẫu không hợp lệ."
            : status === 404 && error.code
              ? "Tài nguyên không tồn tại."
              : error.code
                ? "Dữ liệu trùng hoặc quan hệ không hợp lệ."
                : error.message,
  });
});
if (require.main === module) {
  const { port, host, publicOrigin } = serverConfig();
  const server = app.listen(port, host);
  server.once("listening", () =>
    console.log(`UniBorrow đang chạy tại ${publicOrigin} (${host}:${port})`),
  );
  server.once("error", async (error) => {
    console.error("Không thể khởi động UniBorrow:", error.code || error.name);
    await db.end();
    process.exitCode = 1;
  });
}
module.exports = { app, db };
