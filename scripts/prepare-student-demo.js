// Explicit opt-in only. Never uses the application's DB_NAME as its write target.
const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { config, migrate } = require('./migrate');
const { assertDemoDatabase, seedStudents } = require('./seed-students');
const { digest } = require('./snapshot');
async function fingerprints(c) {
  const [tables] = await c.query('SHOW TABLES'); const result={};
  for(const t of tables) {
    const name=Object.values(t)[0];
    if(name==='sessions') continue; // Existing running servers can expire sessions independently.
    const [rows]=await c.query('SELECT * FROM ?? ORDER BY 1',[name]);
    result[name]={count:rows.length,digest:digest(rows)};
  }
  return result;
}
async function backupDemo(database) {
  assertDemoDatabase(database);
  const original=process.env.DB_NAME;
  try { process.env.DB_NAME=database; return await require('./backup').backupAndVerify(); }
  finally { process.env.DB_NAME=original; }
}
async function prepare(database, directory) {
  assertDemoDatabase(database);
  const primary=await mysql.createConnection(config());
  const c=await mysql.createConnection(config(database));
  try {
    const before=await fingerprints(primary);
    const originalDemo=await fingerprints(c);
    const backup=await backupDemo(database);
    await migrate(c);
    const result=await seedStudents(c,{directory});
    const currentDemo=await fingerprints(c);
    // Only users/profiles/cards gain rows; all pre-existing rows must be preserved too.
    const snapshot=JSON.parse(await fs.readFile(backup,'utf8'));
    for(const table of snapshot.tables) {
      if(table.name==='schema_migrations'||table.name==='sessions') continue;
      const [rows]=await c.query('SELECT * FROM ?? ORDER BY 1',[table.name]);
      const byId=new Map(rows.map(r=>[Object.values(r)[0],r]));
      for(const row of table.rows) if(digest(byId.get(Object.values(row)[0]))!==digest(row))
        throw Error('Dữ liệu demo gốc đã thay đổi: '+table.name);
    }
    const after=await fingerprints(primary);
    if(digest(before)!==digest(after)) throw Error('Fingerprint database chính khác trước kiểm chứng.');
    const evidence={...result,backup,primaryUnchanged:true,originalDemo,currentDemo};
    await fs.writeFile(path.join(result.directory,'verification.json'),JSON.stringify(evidence,null,2),{mode:0o600});
    return { ...result,backup,primaryUnchanged:true,existingDemoRowsUnchanged:true };
  } finally { await c.end(); await primary.end(); }
}
if(require.main===module) {
  const args=process.argv.slice(2),arg=flag=>args.includes(flag)?args[args.indexOf(flag)+1]:undefined;
  prepare(arg('--database'),arg('--directory')).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.code||e.message);process.exitCode=1;});
}
module.exports={ prepare, backupDemo, fingerprints };
