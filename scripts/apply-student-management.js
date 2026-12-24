const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');
const {config, applyManagedStudents} = require('./migrate');
const {backupAndVerify} = require('./backup');
const {insertSnapshot, digest} = require('./snapshot');

async function preserved(c, snapshot) {
  for (const table of snapshot.tables) {
    const [rows] = await c.query('SELECT * FROM ?? ORDER BY 1', [table.name]);
    if (table.name === 'schema_migrations') {
      const existing = rows.filter(r => table.rows.some(old => old.version === r.version));
      if (digest(existing) !== digest(table.rows)) throw Error('Bản ghi migration cũ khác backup.');
    } else if (digest(rows) !== digest(table.rows)) {
      throw Error('Dữ liệu khác backup: ' + table.name + '. Không tiếp tục.');
    }
  }
}

async function apply(database) {
  if (!database || database !== process.env.DB_NAME)
    throw Error('Cần chỉ định chính xác database chính đã cấu hình bằng --database.');
  const backup = await backupAndVerify();
  const snapshot = JSON.parse(await fs.readFile(backup, 'utf8'));
  if (snapshot.database !== database) throw Error('Backup không đúng database được chỉ định.');
  const c = await mysql.createConnection(config(null));
  const rehearsal = 'uniborrow_test_student_preflight_' + Date.now();
  let created = false;
  try {
    await c.query('CREATE DATABASE ??', [rehearsal]); created = true;
    await c.changeUser({database: rehearsal});
    await insertSnapshot(c, snapshot);
    await applyManagedStudents(c);
    await applyManagedStudents(c);
    await preserved(c, snapshot);
    // Only the narrow additive migration is allowed on the primary: no backfills or seed.
    await c.changeUser({database});
    await preserved(c, snapshot);
    await applyManagedStudents(c);
    await preserved(c, snapshot);
    const [[students]] = await c.query('SELECT COUNT(*) count FROM students');
    const [[accounts]] = await c.query('SELECT COUNT(*) count FROM student_accounts');
    const result = {database, backup, rehearsalVerified: true, originalRowsPreserved: true,
      students: students.count, studentAccounts: accounts.count};
    const file = path.join(path.dirname(backup), 'student-management-' + Date.now() + '.json');
    await fs.writeFile(file, JSON.stringify(result, null, 2), {flag:'wx', mode:0o600});
    return result;
  } finally {
    if (created) await c.query('DROP DATABASE ??', [rehearsal]);
    await c.end();
  }
}
module.exports = {apply, preserved};
if (require.main === module) {
  const args = process.argv.slice(2);
  const database = args.includes('--database') ? args[args.indexOf('--database') + 1] : undefined;
  apply(database).then(r => console.log(JSON.stringify(r))).catch(e => {
    console.error(e.code || e.message); process.exitCode = 1;
  });
}
