const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const mysql = require('mysql2/promise');
const { chromium, expect } = require('@playwright/test');
const { config } = require('./migrate');
const { assertSeedDatabase } = require('./seed-students');
const { studentEmail } = require('../lib/student-identity');
async function verify(database, directory, approvedPrimaryDatabase) {
  assertSeedDatabase(database, approvedPrimaryDatabase);
  const handoff=JSON.parse(await fs.readFile(path.join(directory,'initial-passwords.json'),'utf8'));
  assert.equal(handoff.database,database);
  const c=await mysql.createConnection(config(database));
  let db, server, browser;
  try {
    const [students]=await c.query("SELECT s.*,a.user_id,a.is_active account_active,u.email,u.role,p.reader_type FROM students s JOIN student_accounts a ON a.student_id=s.id JOIN users u ON u.id=a.user_id JOIN reader_profiles p ON p.user_id=u.id WHERE s.seed_key LIKE 'student-demo-v1-%' ORDER BY s.id");
    assert.equal(students.length,100);assert.equal(handoff.accounts.length,100);
    assert.equal(new Set(students.map(s=>s.student_number)).size,100);
    assert.equal(new Set(students.map(s=>s.user_id)).size,100);
    for(const s of students) {
      assert.match(s.student_number,/^2026\d{5}$/);
      assert.equal(s.email,studentEmail(s.full_name,s.student_number));
      assert.equal(s.role,'reader');assert.equal(s.reader_type,'student');
      assert.equal(s.is_active,1);assert.equal(s.account_active,1);
    }
    // Ephemeral localhost verification server uses the existing test rate limit (200).
    // The persistent demo still uses the normal development limit (30).
    process.env.DB_NAME=database;process.env.APP_ORIGIN='';process.env.APP_ORIGIN_ALIASES='';process.env.NODE_ENV='test';
    const app=require('../app');db=app.db;
    server=await new Promise(resolve=>{const s=app.app.listen(0,'127.0.0.1',()=>resolve(s));});
    const base='http://127.0.0.1:'+server.address().port;
    const removed=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'No registration',email:'no@example.test',password:'NotAnAccount123!'})});
    assert.equal(removed.status,404);
    let successful=0;
    for(const a of handoff.accounts) {
      const me=await fetch(base+'/api/auth/me');const guest=await me.json();
      let cookie=me.headers.getSetCookie()[0].split(';')[0];
      const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json','X-CSRF-Token':guest.csrfToken},body:JSON.stringify({email:a.email,password:a.password})});
      assert.equal(login.status,200);
      const data=await login.json();assert.equal(data.user.id,a.user_id);successful++;
      cookie=login.headers.getSetCookie()[0].split(';')[0];
      const logout=await fetch(base+'/api/auth/logout',{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json','X-CSRF-Token':data.csrfToken},body:'{}'});
      assert.equal(logout.status,200);
    }
    browser=await chromium.launch();const page=await browser.newPage();const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    // Avoid downloading book cover images during auth verification.
    await page.route('https://covers.openlibrary.org/**',r=>r.abort());
    await page.goto(base+'/login');
    await expect(page.locator('#authSwitch,#authName')).toHaveCount(0);
    await page.locator('#authEmail').fill(handoff.accounts[0].email);
    await page.locator('#authPassword').fill(handoff.accounts[0].password);
    await page.locator('#authSubmit').click();
    await expect(page.locator('#currentUser')).toContainText(students[0].full_name);
    await page.evaluate(async()=>{
      const me=await(await fetch('/api/auth/me')).json();
      await fetch('/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':me.csrfToken},body:'{}'});
    });
    assert.deepEqual(errors,[]);
    const result={database,students:100,accounts:100,successfulHttpLogins:successful,chromiumLogin:true,registrationRemoved:true};
    await fs.writeFile(path.join(directory,'authentication-verification.json'),JSON.stringify(result,null,2),{mode:0o600});
    return result;
  } finally {
    if(browser) await browser.close();if(server) await new Promise(r=>server.close(r));
    if(db) await db.end();await c.end();
  }
}
if(require.main===module) {
  const args=process.argv.slice(2),arg=flag=>args.includes(flag)?args[args.indexOf(flag)+1]:undefined;
  verify(arg('--database'),arg('--directory')).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.code||e.name);process.exitCode=1;});
}
module.exports={verify};
