const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');
const {config} = require('./migrate');
const {seedStudents, assertDemoDatabase, validateStudentSource} = require('./seed-students');
const {backupAndVerify} = require('./backup');
const {insertSnapshot, digest} = require('./snapshot');

async function originalsPreserved(c, snapshot) {
  const appendable = new Set(['users', 'students', 'student_accounts', 'reader_profiles', 'library_cards']);
  for (const table of snapshot.tables) {
    if (table.name === 'sessions') continue; // Normal login/expiration, not business history.
    const [rows] = await c.query('SELECT * FROM ?? ORDER BY 1', [table.name]);
    const byId = new Map(rows.map(r => [Object.values(r)[0], r]));
    for (const old of table.rows) {
      const current = byId.get(Object.values(old)[0]);
      if (!current || digest(current) !== digest(old)) throw Error('Bản ghi cũ khác backup: ' + table.name);
    }
    if (!appendable.has(table.name) && rows.length !== table.rows.length)
      throw Error('Số dòng lịch sử/danh mục thay đổi: ' + table.name);
  }
}
async function run(database, sourceDatabase, directory) {
  if (!database || database !== process.env.DB_NAME)
    throw Error('Phải chỉ định chính xác database chính đã cấu hình bằng --database.');
  assertDemoDatabase(sourceDatabase);
  if (!directory) throw Error('Cần thư mục bàn giao riêng ngoài Git.');
  const sourceConnection = await mysql.createConnection(config(sourceDatabase));
  let source;
  try {
    [source] = await sourceConnection.query("SELECT s.seed_key,s.full_name,s.student_number,s.enrollment_year,u.email FROM students s JOIN student_accounts a ON a.student_id=s.id JOIN users u ON u.id=a.user_id JOIN reader_profiles p ON p.user_id=u.id WHERE s.seed_key LIKE 'student-demo-v1-%' AND u.role='reader' AND p.reader_type='student' ORDER BY s.id");
  } finally { await sourceConnection.end(); }
  validateStudentSource(source);
  const backup = await backupAndVerify();
  const snapshot = JSON.parse(await fs.readFile(backup, 'utf8'));
  if (snapshot.database !== database) throw Error('Backup không đúng database chính.');
  const c = await mysql.createConnection(config(null));
  const rehearsal = 'uniborrow_test_primary_import_' + Date.now();
  let created = false;
  try {
    await c.query('CREATE DATABASE ??', [rehearsal]); created = true;
    await c.changeUser({database: rehearsal}); await insertSnapshot(c, snapshot);
    const rehearsalDirectory = path.join(directory, 'rehearsal-' + Date.now());
    await seedStudents(c, {directory: rehearsalDirectory, sourceStudents: source});
    const repeated = await seedStudents(c, {directory: rehearsalDirectory, sourceStudents: source});
    if (repeated.inserted !== 0 || repeated.skipped !== 100) throw Error('Seed phục hồi chạy lặp không nhất quán.');
    await originalsPreserved(c, snapshot);
    await c.changeUser({database});
    await originalsPreserved(c, snapshot);
    const result = await seedStudents(c, {directory, sourceStudents: source, approvedPrimaryDatabase: database});
    await originalsPreserved(c, snapshot);
    const resultAgain = await seedStudents(c, {directory, sourceStudents: source, approvedPrimaryDatabase: database});
    if (resultAgain.inserted !== 0 || resultAgain.skipped !== 100) throw Error('Seed chính chạy lặp không nhất quán.');
    await originalsPreserved(c, snapshot);
    const [[users]] = await c.query('SELECT COUNT(*) count FROM users');
    const [[students]] = await c.query('SELECT COUNT(*) count FROM students');
    const [[accounts]] = await c.query('SELECT COUNT(*) count FROM student_accounts');
    const evidence = {...result, sourceDatabase, backup, rehearsalVerified: true, repeatInserted: 0,
      originalRowsPreserved: true, totalUsers: users.count, totalStudents: students.count, totalLinks: accounts.count};
    await fs.writeFile(path.join(result.directory, 'primary-import-verification.json'), JSON.stringify(evidence, null, 2), {mode:0o600});
    return evidence;
  } finally {
    if (created) await c.query('DROP DATABASE ??', [rehearsal]);
    await c.end();
  }
}
module.exports = {run, originalsPreserved};
if (require.main === module) {
  const args = process.argv.slice(2), value = flag => args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;
  run(value('--database'), value('--source-database'), value('--directory'))
    .then(r => console.log(JSON.stringify(r)))
    .catch(e => {console.error(e.code || e.message); process.exitCode = 1;});
}
