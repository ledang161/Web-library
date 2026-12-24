const fs = require('node:fs/promises');
const path = require('node:path');
const {randomBytes, randomUUID} = require('node:crypto');
const mysql = require('mysql2/promise');
const {config} = require('./migrate');
const {hashPassword} = require('../lib/security');
const {backupAndVerify} = require('./backup');
const {insertSnapshot, digest} = require('./snapshot');

function validateAdmins(admins) {
  if (!Array.isArray(admins) || admins.length !== 2 || new Set(admins.map(a => a.email)).size !== 2)
    throw Error('Cần đúng hai Admin mới với email riêng.');
  for (const a of admins)
    if (typeof a.name !== 'string' || !a.name.trim() || a.name.length > 100 || typeof a.email !== 'string' || a.email.length > 100 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email) ||
        !/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(a.passwordHash))
      throw Error('Thông tin Admin không hợp lệ.');
}
async function replace(c, admins) {
  validateAdmins(admins);
  await c.beginTransaction();
  try {
    for (const version of ['002_library_physical', '004_managed_students']) {
      const [rows] = await c.query('SELECT version FROM schema_migrations WHERE version=? FOR UPDATE', [version]);
      if (!rows.length) throw Error('Thiếu checkpoint thư viện.');
    }
    const existing = new Map();
    for (const admin of admins) {
      const [[row]] = await c.query('SELECT id,role,password FROM users WHERE email=? FOR UPDATE', [admin.email]);
      if (row && (row.role !== 'admin' || row.password !== admin.passwordHash))
        throw Error('Email Admin đã tồn tại; không ghi đè tài khoản hoặc mật khẩu.');
      if (row) existing.set(admin.email, row.id);
    }
    const [targets] = await c.query(`SELECT s.id student_id,a.user_id,u.role,p.reader_type
      FROM students s LEFT JOIN student_accounts a ON a.student_id=s.id
      LEFT JOIN users u ON u.id=a.user_id LEFT JOIN reader_profiles p ON p.user_id=u.id
      WHERE s.seed_key LIKE 'student-demo-v1-%' ORDER BY s.id FOR UPDATE`);
    if (targets.length !== 0 && targets.length !== 100) throw Error('Tập mô phỏng không còn đúng100; cần đối chiếu lại.');
    if (targets.some(r => !r.user_id || r.role !== 'reader' || r.reader_type !== 'student'))
      throw Error('Liên kết/quyền của tài khoản mô phỏng đã thay đổi; không xóa tự động.');
    const userIds = targets.map(r => r.user_id), studentIds = targets.map(r => r.student_id);
    if (userIds.length) {
      const [references] = await c.query(`SELECT TABLE_NAME t,COLUMN_NAME c FROM information_schema.KEY_COLUMN_USAGE
        WHERE REFERENCED_TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME='users'`);
      const owned = new Set(['sessions.user_id', 'reader_profiles.user_id', 'library_cards.user_id', 'student_accounts.user_id']);
      for (const ref of references) {
        if (owned.has(ref.t + '.' + ref.c)) continue;
        const [[count]] = await c.query('SELECT COUNT(*) n FROM ?? WHERE ?? IN (?)', [ref.t, ref.c, userIds]);
        if (count.n) throw Error('Tài khoản mô phỏng có lịch sử/tham chiếu; không xóa: ' + ref.t);
      }
      const [studentReferences] = await c.query(`SELECT TABLE_NAME t,COLUMN_NAME c FROM information_schema.KEY_COLUMN_USAGE
        WHERE REFERENCED_TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME='students'`);
      for (const ref of studentReferences) {
        if (ref.t === 'student_accounts' && ref.c === 'student_id') continue;
        const [[count]] = await c.query('SELECT COUNT(*) n FROM ?? WHERE ?? IN (?)', [ref.t, ref.c, studentIds]);
        if (count.n) throw Error('Sinh viên mô phỏng có tham chiếu; không xóa: ' + ref.t);
      }
      for (const table of ['sessions', 'library_cards', 'reader_profiles', 'student_accounts'])
        await c.query('DELETE FROM ?? WHERE user_id IN (?)', [table, userIds]);
      await c.query('DELETE FROM students WHERE id IN (?)', [studentIds]);
      await c.query('DELETE FROM users WHERE id IN (?)', [userIds]);
    }
    const accounts = []; let createdAdmins = 0;
    for (const admin of admins) {
      let id = existing.get(admin.email);
      if (!id) {
        const [inserted] = await c.query("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')", [admin.name, admin.email, admin.passwordHash]);
        id = inserted.insertId; createdAdmins++;
      }
      accounts.push({id, name: admin.name, email: admin.email, role: 'admin'});
    }
    await c.commit();
    return {removedDemoAccounts: userIds.length, removedUserIds: userIds, removedStudentIds: studentIds, createdAdmins, accounts};
  } catch (error) {await c.rollback(); throw error;}
}
async function checkPreserved(c, snapshot, result) {
  const users = new Set(result.removedUserIds), students = new Set(result.removedStudentIds);
  for (const table of snapshot.tables) {
    if (table.name === 'sessions') continue;
    const protectedRows = table.rows.filter(r =>
      table.name === 'users' ? !users.has(r.id) : table.name === 'students' ? !students.has(r.id) :
      ['student_accounts', 'reader_profiles', 'library_cards'].includes(table.name) ? !users.has(r.user_id) : true);
    const [rows] = await c.query('SELECT * FROM ?? ORDER BY 1', [table.name]);
    const byId = new Map(rows.map(r => [Object.values(r)[0], r]));
    for (const old of protectedRows) {
      const current = byId.get(Object.values(old)[0]);
      if (!current || digest(current) !== digest(old)) throw Error('Bản ghi ngoài tập gỡ đã thay đổi: ' + table.name);
    }
    if (rows.length !== protectedRows.length + (table.name === 'users' ? result.createdAdmins : 0))
      throw Error('Số dòng không khớp tập được phép: ' + table.name);
  }
}
async function planFor(directory, database) {
  await fs.mkdir(directory, {recursive: true, mode: 0o700}); directory = await fs.realpath(directory);
  const repo = await fs.realpath(path.join(__dirname, '..')), relative = path.relative(repo, directory);
  if (!relative || (!relative.startsWith('..' + path.sep) && !path.isAbsolute(relative)))
    throw Error('File mật khẩu phải ở ngoài repository.');
  const file = path.join(directory, 'operation.json');
  let plan;
  try {plan = JSON.parse(await fs.readFile(file, 'utf8'));}
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const accounts = [];
    for (let i = 1; i <= 2; i++) {
      const password = randomBytes(24).toString('base64url');
      accounts.push({name: 'Quản trị viên 0' + i, email: 'admin0' + i + '@uniborrow.local', password, passwordHash: await hashPassword(password)});
    }
    plan = {database, accounts};
    const handle = await fs.open(file, 'wx', 0o600);
    try {await handle.writeFile(JSON.stringify(plan, null, 2)); await handle.sync();} finally {await handle.close();}
  }
  if (plan.database !== database) throw Error('Thư mục mật khẩu thuộc database khác.');
  validateAdmins(plan.accounts); return {directory, accounts: plan.accounts};
}
async function run(database, directory) {
  if (!database || database !== process.env.DB_NAME || !directory)
    throw Error('Cần chỉ định đúng database chính và thư mục bàn giao riêng.');
  const plan = await planFor(directory, database);
  const backup = await backupAndVerify(), snapshot = JSON.parse(await fs.readFile(backup, 'utf8'));
  if (snapshot.database !== database) throw Error('Backup không đúng database.');
  const c = await mysql.createConnection(config(null));
  const rehearsal = 'uniborrow_test_replace_demo_' + Date.now(); let created = false;
  try {
    await c.query('CREATE DATABASE ??', [rehearsal]); created = true;
    await c.changeUser({database: rehearsal}); await insertSnapshot(c, snapshot);
    const trial = await replace(c, plan.accounts); await checkPreserved(c, snapshot, trial);
    await replace(c, plan.accounts); await checkPreserved(c, snapshot, trial);
    await c.changeUser({database});
    // Main rows must still match the backup before applying the scoped operation.
    for (const table of snapshot.tables) {
      if (table.name === 'sessions') continue;
      if (digest((await c.query('SELECT * FROM ?? ORDER BY 1', [table.name]))[0]) !== digest(table.rows))
        throw Error('Dữ liệu chính thay đổi sau backup: ' + table.name);
    }
    const result = await replace(c, plan.accounts); await checkPreserved(c, snapshot, result);
    const accounts = result.accounts.map(a => ({...a, password: plan.accounts.find(p => p.email === a.email).password}));
    const credentials = path.join(plan.directory, 'admin-credentials.json');
    await fs.writeFile(credentials, JSON.stringify({database, accounts}, null, 2), {mode:0o600});
    const evidence = {...result, database, backup, rehearsalVerified: true, originalRowsPreserved: true, credentials};
    await fs.writeFile(path.join(plan.directory, 'result-' + randomUUID() + '.json'), JSON.stringify(evidence, null, 2), {flag:'wx', mode:0o600});
    return evidence;
  } finally {if (created) await c.query('DROP DATABASE ??', [rehearsal]); await c.end();}
}
module.exports = {replace, run, checkPreserved};
if (require.main === module) {
  const args = process.argv.slice(2), value = flag => args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;
  run(value('--database'), value('--directory')).then(r => console.log(JSON.stringify({
    database:r.database, removedDemoAccounts:r.removedDemoAccounts, createdAdmins:r.createdAdmins,
    accounts:r.accounts, backup:r.backup, credentials:r.credentials,
    rehearsalVerified:r.rehearsalVerified, originalRowsPreserved:r.originalRowsPreserved,
  })))
    .catch(e => {console.error(e.code || e.message); process.exitCode = 1;});
}
