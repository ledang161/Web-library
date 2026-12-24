const fs=require('node:fs/promises');
const path=require('node:path');
const mysql=require('mysql2/promise');
const {config}=require('./migrate');
const {backupAndVerify}=require('./backup');
const {insertSnapshot,digest}=require('./snapshot');

function sourceRows(snapshot){
  const rows=name=>snapshot.tables.find(t=>t.name===name)?.rows||[];
  const students=rows('students').filter(r=>/^student-demo-v1-(?:[1-9]|[1-9]\d|100)$/.test(r.seed_key));
  if(students.length!==100)throw Error('Backup phải có đúng100 sinh viên.');
  const ids=new Set(students.map(r=>r.id));
  const links=rows('student_accounts').filter(r=>ids.has(r.student_id));
  const users=new Set(links.map(r=>r.user_id));
  const result={users:rows('users').filter(r=>users.has(r.id)),students,
    student_accounts:links,reader_profiles:rows('reader_profiles').filter(r=>users.has(r.user_id)),
    library_cards:rows('library_cards').filter(r=>users.has(r.user_id))};
  if(Object.values(result).some(r=>r.length!==100))throw Error('Thiếu liên kết/hồ sơ/thẻ của bộ100.');
  if(result.users.some(r=>r.role!=='reader'||!r.email.endsWith('@phenika.edu.vn')))
    throw Error('Nguồn không đúng bộ sinh viên được chọn.');
  return result;
}
async function restore(c,source){
  await c.beginTransaction();
  try{
    for(const version of ['002_library_physical','004_managed_students'])
      await c.query('SELECT version FROM schema_migrations WHERE version=? FOR UPDATE',[version]);
    const [demo]=await c.query("SELECT id FROM users WHERE email='demo@uniborrow.local' FOR UPDATE");
    const demoIds=demo.map(r=>r.id);
    if(demoIds.length){
      const [refs]=await c.query("SELECT TABLE_NAME t,COLUMN_NAME c FROM information_schema.KEY_COLUMN_USAGE WHERE REFERENCED_TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME='users'");
      for(const ref of refs){
        if(['sessions.user_id','reader_profiles.user_id','library_cards.user_id'].includes(ref.t+'.'+ref.c))continue;
        const [[n]]=await c.query('SELECT COUNT(*) n FROM ?? WHERE ?? IN (?)',[ref.t,ref.c,demoIds]);
        if(n.n)throw Error('Tài khoản demo có lịch sử/tham chiếu, không tự xóa: '+ref.t);
      }
      for(const table of ['sessions','library_cards','reader_profiles'])
        await c.query('DELETE FROM ?? WHERE user_id IN (?)',[table,demoIds]);
      await c.query('DELETE FROM users WHERE id IN (?)',[demoIds]);
    }
    let inserted=0;
    for(const [table,rows]of Object.entries(source)){
      for(const row of rows){
        const key=table==='reader_profiles'?'user_id':'id';
        const [[existing]]=await c.query('SELECT * FROM ?? WHERE ??=? FOR UPDATE',[table,key,row[key]]);
        if(existing){if(digest(existing)!==digest(row))throw Error('ID đã có dữ liệu khác; không ghi đè: '+table);continue;}
        await c.query('INSERT INTO ?? SET ?',[table,row]);if(table==='users')inserted++;
      }
    }
    await c.commit();return{restoredAccounts:inserted,removedDemoAccounts:demoIds.length,removedDemoIds:demoIds};
  }catch(e){await c.rollback();throw e;}
}
async function preserved(c,before,result,source){
  for(const table of before.tables){
    if(table.name==='sessions')continue;
    const expected=table.rows.filter(r=>table.name==='users'?!result.removedDemoIds.includes(r.id):
      ['reader_profiles','library_cards'].includes(table.name)?!result.removedDemoIds.includes(r.user_id):true);
    const [rows]=await c.query('SELECT * FROM ?? ORDER BY 1',[table.name]);
    const key=table.name==='reader_profiles'?'user_id':Object.keys(table.rows[0]||source[table.name]?.[0]||{id:0})[0];
    const byId=new Map(rows.map(r=>[r[key],r]));
    for(const row of expected)if(!byId.has(row[key])||digest(row)!==digest(byId.get(row[key])))throw Error('Hàng có sẵn thay đổi: '+table.name);
    for(const row of source[table.name]||[])if(digest(row)!==digest(byId.get(row[key])))throw Error('Khôi phục không khớp: '+table.name);
    const merged=new Set([...expected,...(source[table.name]||[])].map(r=>r[key]));
    if(rows.length!==merged.size)throw Error('Số dòng không khớp: '+table.name);
  }
}
async function run(database,sourceFile){
  if(!database||database!==process.env.DB_NAME||!sourceFile)throw Error('Cần đúng database chính và backup nguồn.');
  const source=sourceRows(JSON.parse(await fs.readFile(sourceFile,'utf8')));
  const backup=await backupAndVerify();const before=JSON.parse(await fs.readFile(backup,'utf8'));
  const c=await mysql.createConnection(config(null));
  const name='uniborrow_test_restore_students_'+Date.now();let created=false;
  try{
    await c.query('CREATE DATABASE ??',[name]);created=true;await c.changeUser({database:name});await insertSnapshot(c,before);
    const trial=await restore(c,source);await preserved(c,before,trial,source);
    await restore(c,source);await preserved(c,before,trial,source);
    await c.changeUser({database});
    for(const t of before.tables)if(t.name!=='sessions'&&digest((await c.query('SELECT * FROM ?? ORDER BY 1',[t.name]))[0])!==digest(t.rows))throw Error('Chính thay đổi sau backup: '+t.name);
    const result=await restore(c,source);await preserved(c,before,result,source);
    const evidence={...result,database,backup,sourceFile,rehearsalVerified:true,existingRowsPreserved:true};
    await fs.writeFile(path.join(path.dirname(backup),'student-restore-'+Date.now()+'.json'),JSON.stringify(evidence,null,2),{flag:'wx',mode:0o600});
    return evidence;
  }finally{if(created)await c.query('DROP DATABASE ??',[name]);await c.end();}
}
module.exports={sourceRows,restore,preserved,run};
if(require.main===module){const args=process.argv.slice(2),v=f=>args.includes(f)?args[args.indexOf(f)+1]:undefined;
run(v('--database'),v('--source-backup')).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.code||e.message);process.exitCode=1;});}
