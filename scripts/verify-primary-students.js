const {config} = require('./migrate'); // Load configuration without printing credentials.
const {verify} = require('./verify-student-demo');
const args = process.argv.slice(2), value = flag => args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;
const database = value('--database');
if (!database || database !== process.env.DB_NAME) {
  console.error('Phải chỉ định đúng database chính đã cấu hình.');
  process.exitCode = 1;
} else {
  verify(database, value('--directory'), database)
    .then(r => console.log(JSON.stringify(r)))
    .catch(e => {console.error(e.code || e.name); process.exitCode = 1;});
}
