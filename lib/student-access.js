// Student identity is a managed database relationship, never an email-domain guess.
async function studentAllowed(c, user, lock = false) {
  if (user.role !== 'reader') return true;
  const [[r]] = await c.query(`SELECT p.reader_type,a.id account_id,a.is_active account_active,
    s.id student_id,s.is_active student_active FROM users u
    LEFT JOIN reader_profiles p ON p.user_id=u.id
    LEFT JOIN student_accounts a ON a.user_id=u.id
    LEFT JOIN students s ON s.id=a.student_id
    WHERE u.id=?${lock ? ' FOR UPDATE' : ''}`, [user.id]);
  // Missing profiles cannot establish a reader group; never allow incomplete identities.
  if (!r || !r.reader_type) return false;
  if (r.reader_type !== 'student' && !r.account_id) return true;
  return !!(r.account_id && r.student_id && r.account_active === 1 && r.student_active === 1);
}
module.exports = { studentAllowed };
