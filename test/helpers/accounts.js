// Direct SQL fixtures only; no application endpoint or test-only auth bypass.
const { hashPassword } = require('../../lib/security');
async function provisionAccount(c, { email, role = 'reader', name = 'Test', readerType = 'student', password = 'Testing2026!' }) {
  const [[{ db }]] = await c.query('SELECT DATABASE() db');
  if (!/^uniborrow_test_/.test(db)) throw Error('Fixtures require an isolated test database.');
  const [u] = await c.query('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)', [name,email,await hashPassword(password),role]);
  if (role === 'reader') {
    await c.query('INSERT INTO reader_profiles(user_id,reader_type) VALUES(?,?)',[u.insertId,readerType]);
    if (readerType === 'student') {
      const number = '2026' + String(u.insertId).padStart(5,'0');
      const [s] = await c.query('INSERT INTO students(full_name,student_number) VALUES(?,?)',[name,number]);
      await c.query('INSERT INTO student_accounts(student_id,user_id) VALUES(?,?)',[s.insertId,u.insertId]);
    }
  }
  return u.insertId;
}
async function enrollTestStudents(c) {
  const [[{ db }]] = await c.query('SELECT DATABASE() db');
  if (!/^uniborrow_test_/.test(db)) throw Error('Fixtures require an isolated test database.');
  const [rows] = await c.query("SELECT u.id,u.name FROM users u LEFT JOIN reader_profiles p ON p.user_id=u.id WHERE u.role='reader' AND (p.reader_type='student' OR p.reader_type IS NULL)");
  for (const u of rows) {
    await c.query('INSERT IGNORE INTO reader_profiles(user_id) VALUES(?)',[u.id]);
    const [s] = await c.query('INSERT INTO students(full_name,student_number) VALUES(?,?)',[u.name.slice(0,100),'2026'+String(u.id).padStart(5,'0')]);
    await c.query('INSERT INTO student_accounts(student_id,user_id) VALUES(?,?)',[s.insertId,u.id]);
  }
}
module.exports = { provisionAccount, enrollTestStudents };
