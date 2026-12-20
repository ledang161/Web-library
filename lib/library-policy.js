const { validDate } = require("./security");
const fail = (message) => Object.assign(new Error(message), { status: 409 });
function policy(group, kind, inSubject = false) {
  const rows = {
    student: {
      textbook: [10, 150, 0],
      specialist: [5, 90, 2],
      general: [3, 15, 0],
    },
    faculty: {
      textbook: [10, 150, 0],
      specialist: [5, 90, 2],
      general: [5, 15, 2],
    },
    researcher: {
      textbook: [5, 150, 0],
      specialist: [10, 30, 2],
      general: [10, 15, 0],
    },
    other: {
      textbook: [3, 15, 0],
      specialist: [3, 15, 0],
      general: [3, 15, 0],
    },
  };
  const row = rows[group]?.[kind];
  if (!row)
    throw fail("Nhóm bạn đọc hoặc loại tài liệu không được mượn về nhà.");
  const [max, days, renewals] = row;
  return {
    max,
    days: group === "faculty" && inSubject && kind !== "general" ? null : days,
    renewals,
  };
}
function checkQuota(group, counts) {
  let total = 0;
  for (const [kind, n] of Object.entries(counts)) {
    if (!Number.isInteger(n) || n < 0 || n > policy(group, kind).max)
      throw fail("Vượt hạn mức theo loại tài liệu.");
    total += n;
  }
  if (
    group === "student" &&
    (total > 10 || (counts.specialist || 0) + (counts.general || 0) > 5)
  )
    throw fail(
      "Sinh viên tối đa 10 cuốn, trong đó không quá 5 cuốn ngoài giáo trình.",
    );
  if (group === "other" && total > 3)
    throw fail("Nhóm khác được mượn tổng tối đa 3 cuốn.");
}
function addDays(date, days) {
  if (!validDate(date)) throw fail("Ngày không hợp lệ.");
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function renewalDue(loan, today, available, reserved) {
  if (
    !loan.due_date ||
    loan.due_date < today ||
    loan.renewal_count >= loan.max_renewals ||
    !available ||
    reserved
  )
    throw fail(
      "Không đủ điều kiện gia hạn: kiểm tra hạn, số lần, bản sẵn sàng và đặt trước.",
    );
  return addDays(loan.due_date, 3);
}
module.exports = { policy, checkQuota, addDays, renewalDue };
