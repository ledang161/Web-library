const db = require("../database");
async function dashboard() {
  const [copies] = await db.query(
    "SELECT status,COUNT(*) count FROM document_copies GROUP BY status",
  );
  const [readers] = await db.query(
    "SELECT p.reader_type,COUNT(*) count FROM reader_profiles p JOIN users u ON u.id=p.user_id WHERE u.role='reader' GROUP BY p.reader_type",
  );
  const [categories] = await db.query(
    "SELECT d.category,COUNT(*) count FROM loans l JOIN document_copies cp ON cp.id=l.copy_id JOIN documents d ON d.id=cp.document_id GROUP BY d.category",
  );
  const [checkouts] = await db.query(
    "SELECT checkout_date day,COUNT(*) count FROM loans WHERE checkout_date>=DATE_SUB(DATE(CONVERT_TZ(UTC_TIMESTAMP(),'+00:00','+07:00')),INTERVAL 29 DAY) GROUP BY checkout_date ORDER BY checkout_date",
  );
  const [returns] = await db.query(`SELECT day,COUNT(*) count FROM (
    SELECT DATE(received_at) day FROM loans WHERE received_at>=DATE_SUB(DATE(CONVERT_TZ(UTC_TIMESTAMP(),'+00:00','+07:00')),INTERVAL 29 DAY)
    UNION ALL
    SELECT DATE(e.created_at) day FROM loan_events e JOIN loans l ON l.id=e.loan_id
    WHERE e.action='incident_resolved' AND JSON_UNQUOTE(JSON_EXTRACT(e.details,'$.returned'))='true' AND l.received_at IS NULL
      AND e.created_at>=DATE_SUB(DATE(CONVERT_TZ(UTC_TIMESTAMP(),'+00:00','+07:00')),INTERVAL 29 DAY)
    ) actual_returns GROUP BY day ORDER BY day`);
  const [[renewals]] = await db.query(
    "SELECT COUNT(*) count FROM renewal_requests WHERE status='pending'",
  );
  const [[reservations]] = await db.query(
    "SELECT COUNT(*) count FROM reservations WHERE status IN ('waiting','ready')",
  );
  const states = Object.fromEntries(
    copies.map((s) => [s.status, Number(s.count)]),
  );
  return {
    available_copies: states.available || 0,
    borrowed_copies: states.borrowed || 0,
    awaiting_shelving: states.awaiting_shelving || 0,
    pending_renewals: renewals.count,
    active_reservations: reservations.count,
    charts: { copies, readers, categories, checkouts, returns },
  };
}
module.exports = { dashboard };
