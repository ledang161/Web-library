const fs = require('node:fs/promises');
const path = require('node:path');
const { randomBytes, randomInt, randomUUID } = require('node:crypto');
const mysql = require('mysql2/promise');
const { config } = require('./migrate');
const { hashPassword, todayVietnam } = require('../lib/security');
const { studentNumber, studentEmail } = require('../lib/student-identity');
const primaryDatabase = process.env.DB_NAME;
const NOTICE = 'Dữ liệu mô phỏng phục vụ đồ án, không phải danh sách sinh viên hoặc tài khoản email chính thức của trường.';
function assertDemoDatabase(name) {
  if (!/^uniborrow_(test|demo)_[A-Za-z0-9_]+$/.test(name || '') || name === primaryDatabase)
    throw Error('Chỉ cho phép database kiểm thử/demo được chỉ định riêng, không phải DB_NAME chính.');
}
function assertSeedDatabase(name, approvedPrimaryDatabase) {
  if (approvedPrimaryDatabase === undefined) return assertDemoDatabase(name);
  if (!primaryDatabase || name !== primaryDatabase || approvedPrimaryDatabase !== primaryDatabase)
    throw Error('Nhập vào database chính cần chỉ định đúng database đã được cho phép.');
}
function validateStudentSource(rows) {
  if (!Array.isArray(rows) || rows.length !== 100) throw Error('Nguồn phải có đúng100 sinh viên mô phỏng.');
  const keys = new Set(), numbers = new Set(), emails = new Set();
  for (const r of rows) {
    if (!r || typeof r.full_name !== 'string' || !r.full_name.trim() || r.full_name.length > 100 ||
        !/^student-demo-v1-(?:[1-9]|[1-9]\d|100)$/.test(r.seed_key) || keys.has(r.seed_key) ||
        typeof r.student_number !== 'string' || !/^2026\d{5}$/.test(r.student_number) || r.enrollment_year !== 2026 ||
        r.email !== studentEmail(r.full_name, r.student_number) || numbers.has(r.student_number) || emails.has(r.email))
      throw Error('Nguồn sinh viên trùng hoặc không đúng công thức mô phỏng.');
    keys.add(r.seed_key); numbers.add(r.student_number); emails.add(r.email);
  }
}
async function privateDirectory(directory, database) {
  if (!directory) throw Error('Cần thư mục bàn giao riêng ngoài Git.');
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  directory = await fs.realpath(directory);
  const repo = await fs.realpath(path.join(__dirname, '..'));
  const relative = path.relative(repo, directory);
  if (!relative || (!relative.startsWith('..' + path.sep) && !path.isAbsolute(relative)))
    throw Error('Thư mục bàn giao phải nằm ngoài repository.');
  const marker = path.join(directory, 'student-demo.json');
  // Publish a complete marker atomically; concurrent first runs never read partial JSON.
  const temporary = marker + '.' + randomUUID() + '.tmp';
  await fs.writeFile(temporary, JSON.stringify({ database, notice: NOTICE }), { flag: 'wx', mode: 0o600 });
  try { await fs.link(temporary, marker); }
  catch (e) { if(e.code !== 'EEXIST') throw e; }
  finally { await fs.unlink(temporary); }
  if (JSON.parse(await fs.readFile(marker, 'utf8')).database !== database)
    throw Error('Thư mục bàn giao đang thuộc database khác.');
  return directory;
}
const surnames = ['Nguyễn','Trần','Lê','Phạm','Hoàng','Huỳnh','Phan','Vũ','Võ','Đặng','Bùi','Đỗ','Hồ','Ngô','Dương'];
const middles = ['Văn','Thị','Minh','Ngọc','Quang','Thanh','Gia','Hoài','Đức','Bảo','Khánh','Tuấn'];
const names = ['An','Bình','Châu','Dũng','Giang','Hà','Hải','Hạnh','Hiếu','Hoa','Hùng','Huy','Lan','Linh','Long','Mai','Nam','Nga','Phúc','Quân','Sơn','Tâm','Thảo','Trang','Trung','Tú','Uyên','Việt','Yến','Ánh'];
const pick = xs => xs[randomInt(xs.length)];
const csvCell = x => '"' + String(x).replace(/"/g, '""') + '"';
async function atomicWrite(file, value) {
  const temp = file + '.' + randomUUID() + '.tmp';
  await fs.writeFile(temp, value, { flag: 'wx', mode: 0o600 });
  await fs.rename(temp, file);
}
async function seedStudents(c, { directory, year = 2026, approvedPrimaryDatabase, sourceStudents } = {}) {
  studentNumber(year, 0);
  const [[{ database }]] = await c.query('SELECT DATABASE() AS `database`');
  assertSeedDatabase(database, approvedPrimaryDatabase);
  if (sourceStudents !== undefined) validateStudentSource(sourceStudents);
  const source = new Map((sourceStudents || []).map(r => [r.seed_key, r]));
  directory = await privateDirectory(directory, database);
  const created = [];
  let regenerated = 0;
  let committed = false;
  await c.beginTransaction();
  try {
    await c.query("SELECT version FROM schema_migrations WHERE version='002_library_physical' FOR UPDATE");
    const [checkpoint] = await c.query("SELECT version FROM schema_migrations WHERE version='004_managed_students' FOR UPDATE");
    if (!checkpoint.length) throw Error('Cần migration 004 trước khi seed.');
    // Checkpoint also serializes concurrent exports of the same seed.
    let skipped = 0;
    for(let slot = 1; slot <= 100; slot++) {
      const key = 'student-demo-v1-' + slot;
      const [existing] = await c.query('SELECT id FROM students WHERE seed_key=?', [key]);
      if(existing.length) { skipped++; continue; } // Never repair or overwrite staff edits.
      const original = source.get(key);
      const fullName = original ? original.full_name : pick(surnames) + ' ' + pick(middles) + ' ' + pick(names);
      let inserted = false;
      for(let attempt = 0; attempt < 10000; attempt++) {
        const number = original && attempt === 0 ? original.student_number : studentNumber(year);
        const email = studentEmail(fullName, number);
        const [collisions] = await c.query('SELECT id FROM students WHERE student_number=? UNION ALL SELECT id FROM users WHERE email=? UNION ALL SELECT user_id FROM reader_profiles WHERE reader_code=? UNION ALL SELECT user_id FROM library_cards WHERE code=?', [number,email,number,'DEMO-SV-'+number]);
        if(collisions.length) continue;
        await c.query('SAVEPOINT student_slot');
        try {
          const password = randomBytes(24).toString('base64url');
          const [s] = await c.query('INSERT INTO students(full_name,student_number,enrollment_year,seed_key) VALUES(?,?,?,?)', [fullName,number,year,key]);
          const [u] = await c.query("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'reader')", [fullName,email,await hashPassword(password)]);
          await c.query('INSERT INTO student_accounts(student_id,user_id) VALUES(?,?)', [s.insertId,u.insertId]);
          await c.query("INSERT INTO reader_profiles(user_id,reader_code,reader_type,verified,unit,class_name) VALUES(?,?,'student',TRUE,'Dữ liệu mô phỏng đồ án','DEMO-2026')", [u.insertId,number]);
          await c.query('INSERT INTO library_cards(user_id,code,valid_from,valid_until) VALUES(?,?,?,?)', [u.insertId,'DEMO-SV-'+number,todayVietnam(),`${Number(todayVietnam().slice(0,4))+2}-12-31`]);
          created.push({ student_id:s.insertId,user_id:u.insertId,email,password });
          if (original && number !== original.student_number) regenerated++;
          inserted = true; break;
        } catch(e) {
          await c.query('ROLLBACK TO SAVEPOINT student_slot');
          if(e.code !== 'ER_DUP_ENTRY') throw e;
        }
      }
      if(!inserted) throw Error('Không tìm được MSSV/email duy nhất; đã hoàn tác seed.');
    }
    // Durable private journal precedes COMMIT: a crash after commit cannot lose passwords.
    if(created.length) {
      const journal = path.join(directory,'credentials-'+randomUUID()+'.json');
      const handle = await fs.open(journal,'wx',0o600);
      try { await handle.writeFile(JSON.stringify({ database, notice:NOTICE, accounts:created },null,2)); await handle.sync(); }
      finally { await handle.close(); }
    }
    await c.commit(); committed = true;
    // Retain the checkpoint for serialized exports in a second transaction.
    await c.beginTransaction();
    await c.query("SELECT version FROM schema_migrations WHERE version='002_library_physical' FOR UPDATE");
    await c.query("SELECT version FROM schema_migrations WHERE version='004_managed_students' FOR UPDATE");
    const [rows] = await c.query('SELECT s.id student_id,s.full_name,s.student_number,s.is_active,a.user_id,a.is_active account_active,u.email FROM students s LEFT JOIN student_accounts a ON a.student_id=s.id LEFT JOIN users u ON u.id=a.user_id WHERE s.seed_key LIKE ? ORDER BY s.id', ['student-demo-v1-%']);
    const journals = (await fs.readdir(directory)).filter(x => /^credentials-[a-f0-9-]+\.json$/.test(x));
    const all = [];
    for(const file of journals) {
      const journal = JSON.parse(await fs.readFile(path.join(directory,file),'utf8'));
      if(journal.database !== database) throw Error('Journal không đúng database.');
      all.push(...journal.accounts);
    }
    const accounts = rows.flatMap(r => {
      const entry = all.find(x => x.student_id===r.student_id && x.user_id===r.user_id && x.email===r.email);
      return entry ? [entry] : [];
    });
    await atomicWrite(path.join(directory,'initial-passwords.json'),JSON.stringify({database,notice:NOTICE,usage:'Mật khẩu ban đầu; seed không đặt lại mật khẩu đã được thay đổi.',accounts},null,2));
    const lines = [['STT','Họ tên','MSSV','Email','Trạng thái'], ...rows.map((r,i)=>[i+1,r.full_name,r.student_number,r.email||'',r.is_active&&r.account_active?'Hoạt động':'Không hoạt động'])];
    // The notice is in LUU_Y.txt; the CSV retains exactly the five requested columns.
    await atomicWrite(path.join(directory,'students.csv'),'\uFEFF'+lines.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n');
    await atomicWrite(path.join(directory,'LUU_Y.txt'),NOTICE+'\r\nMSSV tự sinh, không phải mã do trường cấp. Email không phải hộp thư thật.\r\n');
    await c.commit();
    return { database, inserted:created.length, skipped, regenerated, directory, students:rows.length };
  } catch(e) {
    await c.rollback();
    if(committed) e.message = 'Đã commit dữ liệu; mật khẩu còn trong journal riêng. Chạy lại seed để xuất file: '+e.message;
    throw e;
  }
}
async function main() {
  const args=process.argv.slice(2), value=flag=>args[args.indexOf(flag)+1];
  const database=args.includes('--database')?value('--database'):'';
  assertDemoDatabase(database);
  await require('./prepare-student-demo').backupDemo(database);
  const c=await mysql.createConnection(config(database));
  try { console.log(JSON.stringify(await seedStudents(c,{directory:args.includes('--directory')?value('--directory'):undefined}))); }
  finally { await c.end(); }
}
module.exports={ seedStudents, assertDemoDatabase, assertSeedDatabase, validateStudentSource, NOTICE };
if(require.main===module) main().catch(e=>{console.error(e.code||e.message);process.exitCode=1;});
