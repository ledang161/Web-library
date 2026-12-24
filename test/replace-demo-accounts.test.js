const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const mysql=require('mysql2/promise');
const {config,migrate}=require('../scripts/migrate');
const {hashPassword}=require('../lib/security');
const {seedStudents}=require('../scripts/seed-students');
const {provisionAccount}=require('./helpers/accounts');

test('remove only demo100, refuse history/collisions, create two Admins atomically and rerun without reset',{timeout:60000},async()=>{
  assert.ok(require('node:fs').existsSync(path.join(__dirname,'../scripts/replace-demo-accounts.js')),'scoped replacement implementation required');
  const {replace}=require('../scripts/replace-demo-accounts');
  const database='uniborrow_test_replace_demo_'+Date.now();
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'uniborrow-replace-'));
  const c=await mysql.createConnection(config(null));
  try{
    await c.query('CREATE DATABASE ??',[database]);await c.changeUser({database});await migrate(c);
    await provisionAccount(c,{email:'original-admin@example.test',role:'admin'});
    await provisionAccount(c,{email:'original-reader@example.test',readerType:'faculty'});
    const originals=(await c.query('SELECT * FROM users ORDER BY id'))[0];
    await seedStudents(c,{directory});
    const admins=await Promise.all([1,2].map(async i=>({name:'Admin '+i,email:'admin0'+i+'@uniborrow.local',passwordHash:await hashPassword('TestingReplacement2026!')})));
    const target=(await c.query('SELECT user_id FROM student_accounts ORDER BY id LIMIT 1'))[0][0].user_id;
    await c.query("INSERT INTO loan_events(actor_id,action,details) VALUES(?,'preserve_history',JSON_OBJECT())",[target]);
    await assert.rejects(replace(c,admins),/lịch sử|tham chiếu/);
    assert.equal((await c.query('SELECT COUNT(*) n FROM users'))[0][0].n,102);
    await c.query("DELETE FROM loan_events WHERE action='preserve_history'");
    await assert.rejects(replace(c,[{...admins[0],email:'original-admin@example.test'},admins[1]]),/Email/);
    assert.equal((await c.query('SELECT COUNT(*) n FROM students'))[0][0].n,100);
    const result=await replace(c,admins);
    assert.equal(result.removedDemoAccounts,100);assert.equal(result.createdAdmins,2);
    assert.equal((await c.query('SELECT COUNT(*) n FROM users'))[0][0].n,4);
    for(const table of ['students','student_accounts','library_cards'])assert.equal((await c.query('SELECT COUNT(*) n FROM ??',[table]))[0][0].n,0);
    assert.deepEqual((await c.query('SELECT * FROM users WHERE id IN (?) ORDER BY id',[originals.map(r=>r.id)]))[0],originals);
    const again=await replace(c,admins);assert.equal(again.removedDemoAccounts,0);assert.equal(again.createdAdmins,0);
    const [created]=await c.query('SELECT password,role FROM users WHERE email IN (?) ORDER BY email',[admins.map(a=>a.email)]);
    assert.ok(created.every((r,i)=>r.role==='admin'&&r.password===admins[i].passwordHash));
  }finally{await c.query('DROP DATABASE IF EXISTS ??',[database]);await c.end();await fs.rm(directory,{recursive:true,force:true});}
});
