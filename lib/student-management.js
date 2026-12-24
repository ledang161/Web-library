const S = require('./library-service');
const joins = `FROM students s
  LEFT JOIN student_accounts a ON a.student_id=s.id
  LEFT JOIN users u ON u.id=a.user_id
  LEFT JOIN reader_profiles p ON p.user_id=u.id`;
const active = "(s.is_active=1 AND COALESCE(a.is_active,0)=1 AND COALESCE(u.role,'')='reader' AND COALESCE(p.reader_type,'')='student')";

async function list(query) {
  const search = S.text(query.q, 100);
  const status = query.status === undefined ? '' : query.status;
  if (!['', 'active', 'inactive'].includes(status))
    throw S.fail(400, 'Trạng thái sinh viên không hợp lệ.');
  const page = query.page === undefined ? '1' : query.page;
  if (typeof page !== 'string' || !/^[1-9]\d*$/.test(page) || Number(page) > 1000000)
    throw S.fail(400, 'Trang không hợp lệ.');
  const pattern = '%' + search.replace(/[!%_]/g, '!$&') + '%';
  const where = `WHERE (s.full_name LIKE ? ESCAPE '!' OR s.student_number LIKE ? ESCAPE '!' OR u.email LIKE ? ESCAPE '!')` +
    (status ? ` AND ${status === 'active' ? '' : 'NOT '}${active}` : '');
  const parameters = [pattern, pattern, pattern];
  const [[count]] = await S.db.query(`SELECT COUNT(*) total ${joins} ${where}`, parameters);
  const [items] = await S.db.query(`SELECT s.id,s.full_name,s.student_number,s.is_active student_active,
    a.id account_id,a.user_id,a.is_active account_active,u.email,u.role user_role,p.reader_type,
    ${active} is_active ${joins} ${where} ORDER BY s.id LIMIT 20 OFFSET ?`, [...parameters, (Number(page) - 1) * 20]);
  return {items, total: count.total, page: Number(page), pageSize: 20};
}

async function setStatus(student, actor, body) {
  if (!body || Array.isArray(body) || typeof body !== 'object' ||
      Object.keys(body).length !== 1 || typeof body.is_active !== 'boolean')
    throw S.fail(400, 'Chỉ nhận trạng thái is_active đúng hoặc sai.');
  const studentId = S.id(student);
  return S.tx(async c => {
    const [[row]] = await c.query(`SELECT s.id,s.is_active student_active,
      a.id account_id,a.user_id,a.is_active account_active,u.role,p.reader_type
      ${joins} WHERE s.id=? FOR UPDATE`, [studentId]);
    if (!row) throw S.fail(404, 'Không tìm thấy sinh viên.');
    if (!row.account_id || row.role !== 'reader' || row.reader_type !== 'student')
      throw S.fail(409, 'Sinh viên chưa có liên kết tài khoản sinh viên hợp lệ.');
    const value = Number(body.is_active);
    const changed = row.student_active !== value || row.account_active !== value;
    if (changed) {
      await c.query('UPDATE students SET is_active=? WHERE id=?', [value, studentId]);
      await c.query('UPDATE student_accounts SET is_active=? WHERE id=?', [value, row.account_id]);
    }
    // Invalidate immediately; reopening cannot revive a session from before the lock.
    if (changed || !value)
      await c.query('DELETE FROM sessions WHERE user_id=?', [row.user_id]);
    if (changed)
      await S.event(c, actor, value ? 'student_account_unlocked' : 'student_account_locked', {
        student_id: studentId, user_id: row.user_id,
        previous_student_active: !!row.student_active,
        previous_account_active: !!row.account_active, is_active: body.is_active,
      });
    return {id: studentId, is_active: body.is_active, changed};
  });
}
module.exports = {list, setStatus};
