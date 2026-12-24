const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const mysql=require('mysql2/promise');
const {config,migrate}=require('../scripts/migrate');
const {studentEmail}=require('../lib/student-identity');

test('explicit primary opt-in preserves the default demo-only seed restriction',()=>{
  const {assertSeedDatabase}=require('../scripts/seed-students');
  assert.equal(typeof assertSeedDatabase,'function','explicit database guard required');
  const primary=process.env.DB_NAME;
  assert.throws(()=>assertSeedDatabase(primary));
  assert.throws(()=>assertSeedDatabase(primary,'wrong-database'));
  assert.doesNotThrow(()=>assertSeedDatabase(primary,primary));
  assert.throws(()=>assertSeedDatabase('arbitrary_database',primary));
});

test('import source100, regenerate conflicting MSSV/email, preserve original rows and rerun safely', {timeout:60000},async()=>{
  const {seedStudents,validateStudentSource}=require('../scripts/seed-students');
  assert.equal(typeof validateStudentSource,'function','source validation required');
  const source=Array.from({length:100},(_,i)=>{
    const student_number='2026'+String(i).padStart(5,'0');
    return {seed_key:'student-demo-v1-'+(i+1),full_name:'Nguyễn Văn An',student_number,enrollment_year:2026,email:studentEmail('Nguyễn Văn An',student_number)};
  });
  assert.doesNotThrow(()=>validateStudentSource(source));
  assert.throws(()=>validateStudentSource(source.slice(1)));
  assert.throws(()=>validateStudentSource(source.map((r,i)=>i===0?{...r,email:'invalid@example.test'}:r)));
  const c=await mysql.createConnection(config(null));
  const database='uniborrow_test_student_import_'+Date.now();
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'uniborrow-import-'));
  try{
    await c.query('CREATE DATABASE ??',[database]);await c.changeUser({database});await migrate(c);
    // The first imported email is owned by an existing account; another MSSV is occupied.
    await c.query("INSERT INTO users(name,email,password,role) VALUES('Existing account',?,'preserved-original-hash','admin')",[source[0].email]);
    await c.query("INSERT INTO students(full_name,student_number) VALUES('Existing student',?)",[source[1].student_number]);
    await c.query("INSERT INTO loan_events(actor_id,action,details) VALUES(1,'existing_history',JSON_OBJECT('note','preserve existing history'))");
    const originalHistory=(await c.query('SELECT * FROM loan_events ORDER BY id'))[0];
    const originalUsers=(await c.query('SELECT * FROM users ORDER BY id'))[0];
    const originalStudents=(await c.query('SELECT * FROM students ORDER BY id'))[0];
    const result=await seedStudents(c,{directory,sourceStudents:source});
    assert.equal(result.inserted,100);assert.ok(result.regenerated>=2);
    assert.deepEqual((await c.query('SELECT * FROM users WHERE id=?',[originalUsers[0].id]))[0],originalUsers);
    assert.deepEqual((await c.query('SELECT * FROM students WHERE id=?',[originalStudents[0].id]))[0],originalStudents);
    assert.deepEqual((await c.query('SELECT * FROM loan_events ORDER BY id'))[0],originalHistory);
    const [rows]=await c.query("SELECT s.*,u.email,u.password FROM students s JOIN student_accounts a ON a.student_id=s.id JOIN users u ON u.id=a.user_id ORDER BY s.id");
    assert.equal(rows.length,100);
    for(const r of rows){assert.match(r.student_number,/^2026\d{5}$/);assert.equal(r.email,studentEmail(r.full_name,r.student_number));}
    const snapshot=JSON.stringify(rows);
    const again=await seedStudents(c,{directory,sourceStudents:source});assert.equal(again.inserted,0);assert.equal(again.skipped,100);
    assert.equal(JSON.stringify((await c.query("SELECT s.*,u.email,u.password FROM students s JOIN student_accounts a ON a.student_id=s.id JOIN users u ON u.id=a.user_id ORDER BY s.id"))[0]),snapshot);
    assert.deepEqual((await c.query('SELECT * FROM loan_events ORDER BY id'))[0],originalHistory);
    const handoff=JSON.parse(await fs.readFile(path.join(directory,'initial-passwords.json'),'utf8'));
    assert.equal(handoff.accounts.length,100);
  }finally{
    await c.query('DROP DATABASE IF EXISTS ??',[database]);await c.end();
    await fs.rm(directory,{recursive:true,force:true});
  }
});
