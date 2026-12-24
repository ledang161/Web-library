const { randomInt } = require('node:crypto');
function studentNumber(year = 2026, suffix = randomInt(100000)) {
  if (!Number.isInteger(year) || year < 1000 || year > 9999 ||
      !Number.isInteger(suffix) || suffix < 0 || suffix > 99999)
    throw Error('Năm nhập học hoặc phần số MSSV không hợp lệ.');
  return String(year) + String(suffix).padStart(5, '0');
}
function studentEmail(name, number) {
  if (typeof name !== 'string' || !/^\d{9}$/.test(number)) throw Error('Họ tên/MSSV không hợp lệ.');
  const parts = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().trim().split(/\s+/).map(p => p.replace(/[^a-z]/g, '')).filter(Boolean);
  if (!parts.length) throw Error('Họ tên không có ký tự hợp lệ.');
  const given = parts.pop();
  return given + parts.map(p => p[0]).join('') + number.slice(-7) + '@phenika.edu.vn';
}
module.exports = { studentNumber, studentEmail };
