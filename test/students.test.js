const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { chromium, expect } = require('@playwright/test');
const { config, migrate } = require('../scripts/migrate');
const { hashPassword } = require('../lib/security');

test('public registration is absent from the actual login page', async () => {
  const html = await fs.readFile(path.join(__dirname, '../views/index.html'), 'utf8');
  assert.doesNotMatch(html, /authSwitch|authName|Tạo tài khoản/);
});

test('managed student identity, real MySQL seed, authentication and Chromium', { timeout: 180000 }, async () => {
  assert.ok(require('node:fs').existsSync(path.join(__dirname, '../lib/student-identity.js')), 'student identity implementation required');
  const { studentNumber, studentEmail } = require('../lib/student-identity');
  const { seedStudents, assertDemoDatabase } = require('../scripts/seed-students');
  assert.throws(() => assertDemoDatabase('uniborrow'));
  assert.equal(studentNumber(2026, 7), '202600007');
  assert.equal(studentEmail('Nguyễn Văn An', '202612345'), 'annv2612345@phenika.edu.vn');
  assert.equal(studentEmail('  Đặng Thị Ánh  ', '202600007'), 'anhdt2600007@phenika.edu.vn');
  assert.throws(() => studentNumber(2026, 100000));
  assert.throws(() => studentEmail('!!!', '202612345'));
  const name = 'uniborrow_test_students_' + Date.now();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'uniborrow-students-'));
  const c = await mysql.createConnection(config(null));
  let db, server, browser;
  try {
    await c.query('CREATE DATABASE ??', [name]);
    await c.changeUser({ database: name });
    await migrate(c);
    await migrate(c);
    await c.query("CREATE TRIGGER reject_demo_seed BEFORE INSERT ON student_accounts FOR EACH ROW BEGIN IF NEW.user_id>2 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='forced rollback'; END IF; END");
    await assert.rejects(seedStudents(c,{directory:dir}));
    assert.equal((await c.query('SELECT COUNT(*) n FROM students'))[0][0].n,0);
    assert.equal((await c.query('SELECT COUNT(*) n FROM users'))[0][0].n,0);
    await c.query('DROP TRIGGER reject_demo_seed');
    await fs.unlink(path.join(dir,'student-demo.json')); // exercise concurrent first publication too
    const firstConcurrent=await mysql.createConnection(config(name));
    let firstResults;
    try { firstResults=await Promise.all([seedStudents(c,{directory:dir}),seedStudents(firstConcurrent,{directory:dir})]); }
    finally { await firstConcurrent.end(); }
    assert.equal(firstResults.reduce((n,r)=>n+r.inserted,0),100);
    const [rows] = await c.query('SELECT s.*,a.user_id,a.is_active account_active,u.email,u.password,p.reader_type,p.verified FROM students s JOIN student_accounts a ON a.student_id=s.id JOIN users u ON u.id=a.user_id JOIN reader_profiles p ON p.user_id=u.id ORDER BY s.id');
    assert.equal(rows.length, 100);
    assert.equal(new Set(rows.map(r => r.student_number)).size, 100);
    assert.equal(new Set(rows.map(r => r.email)).size, 100);
    for (const r of rows) {
      assert.match(r.student_number, /^2026\d{5}$/);
      assert.equal(r.email, studentEmail(r.full_name, r.student_number));
      assert.match(r.password, /^scrypt\$/);
      assert.equal(r.reader_type, 'student');
      assert.equal(r.verified, 1);
    }
    await assert.rejects(c.query('INSERT INTO student_accounts(student_id,user_id) VALUES(?,?)', [rows[0].id,rows[1].user_id]), { code: 'ER_DUP_ENTRY' });
    await assert.rejects(c.query('INSERT INTO student_accounts(student_id,user_id) VALUES(999999,999999)'), { code: 'ER_NO_REFERENCED_ROW_2' });
    await assert.rejects(c.query("INSERT INTO students(full_name,student_number,enrollment_year) VALUES('Test','202600007',2025)"));
    const credentialFile = path.join(dir, 'initial-passwords.json');
    const credentials = JSON.parse(await fs.readFile(credentialFile, 'utf8')).accounts;
    assert.equal(credentials.length, 100);
    assert.equal(new Set(credentials.map(x => x.password)).size, 100);
    const csv = await fs.readFile(path.join(dir, 'students.csv'));
    assert.equal(csv.subarray(0,3).toString('hex'), 'efbbbf');
    assert.ok(!csv.toString('utf8').includes(credentials[0].password));
    await c.query("UPDATE users SET name='Tên đã chỉnh sửa' WHERE id=?", [rows[0].user_id]);
    await c.query('UPDATE students SET is_active=0 WHERE id=?', [rows[0].id]);
    const c2 = await mysql.createConnection(config(name));
    try {
      const repeated = await Promise.all([seedStudents(c, { directory: dir }),seedStudents(c2, { directory: dir })]);
      assert.ok(repeated.every(x => x.inserted === 0 && x.skipped === 100));
    } finally { await c2.end(); }
    const [[edited]] = await c.query('SELECT u.name,u.password,s.is_active FROM users u JOIN student_accounts a ON a.user_id=u.id JOIN students s ON s.id=a.student_id WHERE u.id=?', [rows[0].user_id]);
    assert.equal(edited.name, 'Tên đã chỉnh sửa');
    assert.equal(edited.password, rows[0].password);
    assert.equal(edited.is_active, 0);
    assert.equal((await fs.readFile(credentialFile,'utf8')).includes(credentials[0].password), true);
    await c.query('UPDATE students SET is_active=1 WHERE id=?', [rows[0].id]);
    const { provisionAccount } = require('./helpers/accounts');
    const admin = await provisionAccount(c, { email: 'admin@test.local', role: 'admin' });
    await provisionAccount(c, { email: 'staff@test.local', role: 'librarian' });
    await provisionAccount(c, { email: 'faculty@test.local', readerType: 'faculty' });
    await provisionAccount(c, { email: 'researcher@test.local', readerType: 'researcher' });
    await provisionAccount(c, { email: 'other@test.local', readerType: 'other' });
    const missingProfile=await provisionAccount(c,{email:'missing-profile@test.local'});
    await c.query('DELETE FROM reader_profiles WHERE user_id=?',[missingProfile]);
    const unlinked = await provisionAccount(c, { email: 'unlinked@test.local' });
    await c.query('DELETE FROM student_accounts WHERE user_id=?', [unlinked]);
    process.env.DB_NAME = name;
    process.env.NODE_ENV = 'test';
    process.env.APP_ORIGIN = '';
    const app = require('../app'); db = app.db;
    server = await new Promise(resolve => { const s=app.app.listen(0,'127.0.0.1',()=>resolve(s)); });
    const base = 'http://127.0.0.1:' + server.address().port;
    function client() {
      let cookie='',csrf='';
      return { async call(url, method='GET', body) {
        const r=await fetch(base+url,{method,headers:{Cookie:cookie,Origin:base,'X-CSRF-Token':csrf,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
        for(const h of r.headers.getSetCookie()) if(h.startsWith('ub_session=')) cookie=h.split(';')[0];
        const data=await r.json(); if(data.csrfToken) csrf=data.csrfToken;
        return {status:r.status,data};
      }, async login(email,password='Testing2026!') { await this.call('/api/auth/me'); return this.call('/api/auth/login','POST',{email,password}); } };
    }
    for (const a of credentials) {
      const cl=client();
      assert.equal((await cl.login(a.email,a.password)).status,200);
      assert.equal((await cl.call('/api/auth/logout','POST',{})).status,200);
    }
    const changedHash=await hashPassword('A deliberately changed password!');
    await c.query('UPDATE users SET password=? WHERE id=?',[changedHash,credentials[0].user_id]);
    await seedStudents(c,{directory:dir});
    assert.equal((await c.query('SELECT password FROM users WHERE id=?',[credentials[0].user_id]))[0][0].password,changedHash);
    const anon=client();
    assert.equal((await anon.login(credentials[0].email,'wrong')).status,401);
    assert.equal((await anon.login('unlinked@test.local')).status,403);
    assert.equal((await anon.login('missing-profile@test.local')).status,403);
    const [[before]] = await c.query('SELECT COUNT(*) n FROM users');
    assert.equal((await anon.call('/api/auth/register','POST',{name:'No',email:'no@test.local',password:'Testing2026!'})).status,404);
    const [[after]]=await c.query('SELECT COUNT(*) n FROM users');assert.equal(after.n,before.n);
    for(const email of ['admin@test.local','staff@test.local','faculty@test.local','researcher@test.local','other@test.local']) assert.equal((await client().login(email)).status,200);
    const good=client(); const a=credentials[1];
    assert.equal((await good.login(a.email,a.password)).status,200);
    assert.equal((await good.call('/api/readers')).status,403);
    assert.equal((await good.call('/api/readers/'+a.user_id,'PATCH',{reader_type:'faculty',student_number:'202600000'})).status,403);
    await c.query("INSERT INTO documents(code,title,author,category) VALUES('STUDENT-TEST','Sách mô phỏng','Test','specialist')");
    const [[doc]]=await c.query("SELECT id FROM documents WHERE code='STUDENT-TEST'");
    const request={items:[{document_id:doc.id,quantity:1}],agreement:true,note:'Dữ liệu mô phỏng'};
    // Existing policy permits submitting a request before warehouse confirmation;
    // stock is enforced when staff assign copies and perform checkout.
    assert.equal((await good.call('/api/requests','POST',request)).status,201);
    await c.query("INSERT INTO document_copies(document_id,accession,location) VALUES(?,'STUDENT-COPY','DEMO')",[doc.id]);
    assert.equal((await good.call('/api/requests','POST',request)).status,201);
    for (const target of ['students','student_accounts','unlink']) {
      const cl=client();assert.equal((await cl.login(a.email,a.password)).status,200);
      if(target==='students') await c.query('UPDATE students SET is_active=0 WHERE id=?',[a.student_id]);
      else if(target==='student_accounts') await c.query('UPDATE student_accounts SET is_active=0 WHERE user_id=?',[a.user_id]);
      else await c.query('DELETE FROM student_accounts WHERE user_id=?',[a.user_id]);
      assert.equal((await cl.call('/api/requests','POST',request)).status,403);
      assert.equal((await client().login(a.email,a.password)).status,403);
      if(target==='students') await c.query('UPDATE students SET is_active=1 WHERE id=?',[a.student_id]);
      else if(target==='student_accounts') await c.query('UPDATE student_accounts SET is_active=1 WHERE user_id=?',[a.user_id]);
      else await c.query('INSERT INTO student_accounts(student_id,user_id) VALUES(?,?)',[a.student_id,a.user_id]);
      assert.equal((await cl.call('/api/requests','POST',request)).status,401, 'revoked session stays revoked');
    }
    const cardClient=client();assert.equal((await cardClient.login(a.email,a.password)).status,200);
    await c.query('UPDATE library_cards SET status="blocked" WHERE user_id=?',[a.user_id]);
    assert.equal((await cardClient.call('/api/requests','POST',request)).status,409);
    await c.query('UPDATE library_cards SET status="active" WHERE user_id=?',[a.user_id]);
    browser=await chromium.launch(); const page=await browser.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/login');
    await expect(page.locator('#authSwitch,#authName')).toHaveCount(0);
    await page.locator('#authEmail').fill(credentials[2].email);
    await page.locator('#authPassword').fill(credentials[2].password);
    await page.locator('#authSubmit').click();
    await expect(page.locator('#currentUser')).toContainText(rows[2].full_name);
    assert.deepEqual(errors,[]);
    assert.ok(admin);
  } finally {
    if(browser) await browser.close();
    if(server) await new Promise(r=>server.close(r));
    if(db) await db.end();
    await c.query('DROP DATABASE IF EXISTS ??',[name]);await c.end();
    await fs.rm(dir,{recursive:true,force:true});
  }
});
