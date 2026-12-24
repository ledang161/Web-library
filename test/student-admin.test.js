const {test}=require('node:test');
const assert=require('node:assert/strict');
const mysql=require('mysql2/promise');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {chromium,expect}=require('@playwright/test');
const {config,migrate}=require('../scripts/migrate');
const {seedStudents}=require('../scripts/seed-students');
const {provisionAccount}=require('./helpers/accounts');

test('additive managed-student upgrade preserves every old row without backfilling accounts',async()=>{
  const {applyManagedStudents}=require('../scripts/migrate');
  assert.equal(typeof applyManagedStudents,'function','narrow additive upgrade required');
  const c=await mysql.createConnection(config(null));const database='uniborrow_test_student_upgrade_'+Date.now();
  try{
    await c.query('CREATE DATABASE ??',[database]);await c.changeUser({database});
    const statements=(await fs.readFile(path.join(__dirname,'../db/schema.sql'),'utf8')).split(';').map(x=>x.trim()).filter(Boolean);
    for(const sql of statements)if(!/^CREATE TABLE IF NOT EXISTS (students|student_accounts)\s/.test(sql))await c.query(sql);
    await c.query("INSERT INTO schema_migrations(version) VALUES('002_library_physical'),('003_document_covers')");
    await c.query("INSERT INTO users(name,email,password,role) VALUES('Preserve','preserve@example.test','unchanged-hash','reader')");
    const before={};for(const r of (await c.query('SHOW TABLES'))[0]){const name=Object.values(r)[0];if(name!=='schema_migrations')before[name]=(await c.query('SELECT * FROM ?? ORDER BY 1',[name]))[0];}
    await applyManagedStudents(c);await applyManagedStudents(c);
    for(const [name,rows]of Object.entries(before))assert.deepEqual((await c.query('SELECT * FROM ?? ORDER BY 1',[name]))[0],rows);
    assert.equal((await c.query('SELECT COUNT(*) n FROM students'))[0][0].n,0);
    assert.equal((await c.query('SELECT COUNT(*) n FROM reader_profiles'))[0][0].n,0);
  }finally{await c.query('DROP DATABASE IF EXISTS ??',[database]);await c.end();}
});

test('Admin student roster: search, permissions, lock/unlock, session revocation and real browser', {timeout:120000},async()=>{
  const name='uniborrow_test_student_admin_'+Date.now();
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'uniborrow-student-admin-'));
  const c=await mysql.createConnection(config(null));
  let server,db,browser;
  try{
    await c.query('CREATE DATABASE ??',[name]);await c.changeUser({database:name});await migrate(c);
    await provisionAccount(c,{email:'admin@test.local',role:'admin'});
    await provisionAccount(c,{email:'staff@test.local',role:'librarian'});
    await provisionAccount(c,{email:'faculty@test.local',readerType:'faculty'});
    await seedStudents(c,{directory});
    const credentials=JSON.parse(await fs.readFile(path.join(directory,'initial-passwords.json'),'utf8')).accounts;
    const a=credentials[0];
    await c.query("UPDATE students SET full_name='Nguyễn Văn An' WHERE id IN (?,?)",[a.student_id,credentials[1].student_id]);
    process.env.DB_NAME=name;process.env.APP_ORIGIN='';process.env.NODE_ENV='test';
    const app=require('../app');db=app.db;
    server=await new Promise(resolve=>{const s=app.app.listen(0,'127.0.0.1',()=>resolve(s));});
    const base='http://127.0.0.1:'+server.address().port;
    function client(){let cookie='',csrf='';return{
      async call(url,method='GET',body,extra={}){
        const r=await fetch(base+url,{method,headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json','X-CSRF-Token':csrf,...extra},body:body===undefined?undefined:JSON.stringify(body)});
        for(const h of r.headers.getSetCookie())if(h.startsWith('ub_session='))cookie=h.split(';')[0];
        const data=await r.json();if(data.csrfToken)csrf=data.csrfToken;return{status:r.status,data};
      },async login(email,password='Testing2026!'){await this.call('/api/auth/me');return this.call('/api/auth/login','POST',{email,password});}
    };}
    const admin=client(),staff=client(),reader=client(),anon=client(),faculty=client();
    assert.equal((await admin.login('admin@test.local')).status,200);
    assert.equal((await staff.login('staff@test.local')).status,200);
    assert.equal((await reader.login(a.email,a.password)).status,200);
    assert.equal((await faculty.login('faculty@test.local')).status,200);
    const listed=await admin.call('/api/students');
    assert.equal(listed.status,200,'Admin list endpoint must exist');
    assert.equal(listed.data.total,100);assert.equal(listed.data.items.length,20);
    assert.ok(!JSON.stringify(listed.data).includes('password'));
    assert.equal((await admin.call('/api/students?q=nguyen%20van%20an')).data.total,2);
    const [[row]]=await c.query('SELECT student_number FROM students WHERE id=?',[a.student_id]);
    for(const q of [a.email,row.student_number]) assert.equal((await admin.call('/api/students?q='+encodeURIComponent(q))).data.total,1);
    assert.equal((await admin.call('/api/students?page=2')).data.items.length,20);
    assert.equal((await admin.call('/api/students?q=%25')).data.total,0,'wildcards are literal');
    assert.equal((await admin.call('/api/students?status=invalid')).status,400);
    assert.equal((await admin.call('/api/students?page=0')).status,400);
    for(const who of [anon,staff,reader,faculty]){
      assert.equal((await who.call('/api/students')).status,who===anon?401:403);
      assert.equal((await who.call('/api/students/'+a.student_id+'/status','PATCH',{is_active:false})).status,who===anon?401:403);
    }
    const endpoint='/api/students/'+a.student_id+'/status';
    assert.equal((await admin.call(endpoint,'PATCH',{is_active:false},{'X-CSRF-Token':''})).status,403);
    assert.equal((await admin.call(endpoint,'PATCH',{is_active:'false'})).status,400);
    assert.equal((await admin.call(endpoint,'PATCH',{is_active:false,role:'admin'})).status,400);
    const [[passwordBefore]]=await c.query('SELECT password FROM users WHERE id=?',[a.user_id]);
    assert.equal((await admin.call(endpoint,'PATCH',{is_active:false})).status,200);
    assert.equal((await reader.call('/api/requests','POST',{agreement:true,items:[]})).status,401);
    assert.equal((await client().login(a.email,a.password)).status,403);
    assert.equal((await admin.call('/api/students?status=inactive')).data.total,1);
    assert.equal((await admin.call(endpoint,'PATCH',{is_active:false})).data.changed,false);
    assert.equal((await c.query("SELECT COUNT(*) n FROM loan_events WHERE action='student_account_locked'"))[0][0].n,1);
    // Reopening restores both flags, including a roster flag disabled independently.
    assert.equal((await admin.call(endpoint,'PATCH',{is_active:true})).status,200);
    assert.equal((await reader.call('/api/requests')).status,401,'old session must stay revoked after reopen');
    assert.equal((await client().login(a.email,a.password)).status,200);
    assert.equal((await c.query('SELECT password FROM users WHERE id=?',[a.user_id]))[0][0].password,passwordBefore.password);
    assert.equal((await admin.call('/api/students/999999/status','PATCH',{is_active:false})).status,404);
    const [orphan]=await c.query("INSERT INTO students(full_name,student_number,enrollment_year) VALUES('Chưa liên kết','202599999',2025)");
    assert.equal((await admin.call('/api/students/'+orphan.insertId+'/status','PATCH',{is_active:true})).status,409);
    await c.query("UPDATE users SET role='librarian' WHERE id=?",[credentials[2].user_id]);
    assert.equal((await admin.call('/api/students/'+credentials[2].student_id+'/status','PATCH',{is_active:false})).status,409);
    await c.query("UPDATE users SET role='reader' WHERE id=?",[credentials[2].user_id]);
    browser=await chromium.launch();const page=await browser.newPage();const errors=[];
    page.on('pageerror',e=>errors.push(e.message));await page.route('https://covers.openlibrary.org/**',r=>r.abort());
    async function loginPage(page,email,password='Testing2026!'){
      await page.goto(base+'/login');await page.locator('#authEmail').fill(email);await page.locator('#authPassword').fill(password);await page.locator('#authSubmit').click();await page.locator('#adminLink').click();
    }
    await loginPage(page,'admin@test.local');
    await expect(page.locator('#studentsSection')).toBeVisible();
    await page.locator('#studentSearch').fill(row.student_number);
    await page.locator('#studentSearchForm').getByRole('button',{name:'Tìm kiếm',exact:true}).click();
    await expect(page.locator('#studentRows tr')).toHaveCount(1);
    await expect(page.locator('#studentRows')).toContainText(a.email);
    const lock=page.locator('#studentRows').getByRole('button',{name:'Khóa tài khoản',exact:true});
    await lock.click();await page.locator('#confirmNo').click();
    await expect(lock).toBeVisible();
    await lock.click();await page.locator('#confirmYes').click();
    await expect(page.locator('#studentRows')).toContainText('Đã khóa');
    await page.locator('#studentRows').getByRole('button',{name:'Mở lại tài khoản',exact:true}).click();await page.locator('#confirmYes').click();
    await expect(page.locator('#studentRows')).toContainText('Hoạt động');
    await page.setViewportSize({width:390,height:844});await page.locator('#studentsSection').scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const staffPage=await browser.newPage();await staffPage.route('https://covers.openlibrary.org/**',r=>r.abort());
    await loginPage(staffPage,'staff@test.local');
    await expect(staffPage.locator('#studentsSection')).toBeHidden();
    await expect(staffPage.locator('a[href="#studentsSection"]:visible')).toHaveCount(0);
    assert.deepEqual(errors,[]);
  }finally{
    if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));if(db)await db.end();
    await c.query('DROP DATABASE IF EXISTS ??',[name]);await c.end();await fs.rm(directory,{recursive:true,force:true});
  }
});
