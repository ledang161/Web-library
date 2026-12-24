"use strict";
window.StudentAdmin = (() => {
  let enabled = false, page = 1, request = 0;
  const element = id => document.getElementById(id);
  async function load() {
    if (!enabled) return;
    const current = ++request;
    const root = element('studentRows');
    element('studentTable').setAttribute('aria-busy', 'true');
    element('studentPrev').disabled = element('studentNext').disabled = true;
    element('studentFeedback').textContent = 'Đang tải danh sách sinh viên…';
    try {
      const query = new URLSearchParams({q: element('studentSearch').value,
        status: element('studentStatus').value, page: String(page)});
      const result = await UB.api('/api/students?' + query);
      if (current !== request) return;
      root.replaceChildren();
      for (const student of result.items) {
        const row = UB.el('tr');
        row.dataset.studentId = student.id;
        for (const value of [student.full_name, student.student_number, student.email || 'Chưa liên kết'])
          row.append(UB.el('td', value));
        const valid = student.account_id && student.user_role === 'reader' && student.reader_type === 'student';
        const status = !valid ? 'Chưa có liên kết hợp lệ' : student.is_active ? 'Hoạt động' : 'Đã khóa';
        const statusCell = UB.el('td');
        statusCell.append(UB.el('span', status, 'status-badge ' + (student.is_active ? 'status-approved' : 'status-rejected')));
        row.append(statusCell);
        const actions = UB.el('td');
        if (valid) {
          const label = student.is_active ? 'Khóa tài khoản' : 'Mở lại tài khoản';
          actions.append(UB.button(label, () => UI.confirm(
            `${label} của ${student.full_name} (MSSV ${student.student_number})? Các phiên đăng nhập hiện tại sẽ kết thúc.`,
            async () => {
              await UB.api('/api/students/' + student.id + '/status', 'PATCH', {is_active: !student.is_active});
              await load();
              UB.message(student.is_active ? 'Đã khóa tài khoản sinh viên.' : 'Đã mở lại tài khoản. Sinh viên cần đăng nhập lại.');
            }), student.is_active ? 'danger' : 'secondary'));
        } else actions.append(UB.el('span', 'Cần kiểm tra liên kết', 'muted'));
        row.append(actions); root.append(row);
      }
      element('studentFeedback').textContent = result.total
        ? `${result.total} sinh viên · Trang ${result.page}/${Math.ceil(result.total / result.pageSize)}`
        : element('studentSearch').value || element('studentStatus').value
          ? 'Không tìm thấy sinh viên phù hợp.'
          : 'Chưa có sinh viên trong danh sách được quản lý.';
      element('studentPrev').disabled = page <= 1;
      element('studentNext').disabled = page * result.pageSize >= result.total;
    } catch (error) {
      if (current !== request) return;
      root.replaceChildren();
      element('studentFeedback').textContent = error.message;
      const retry = UB.el('tr'), cell = UB.el('td'); cell.colSpan = 5;
      cell.append(UB.button('Thử tải lại', load, 'secondary')); retry.append(cell); root.append(retry);
    } finally {
      if (current === request) element('studentTable').setAttribute('aria-busy', 'false');
    }
  }
  function init(user) {
    enabled = user.role === 'admin';
    document.querySelectorAll('[data-admin-only]').forEach(node => node.hidden = !enabled);
    if (!enabled) return;
    element('studentSearchForm').onsubmit = event => {event.preventDefault(); page = 1; load();};
    element('studentStatus').onchange = () => {page = 1; load();};
    element('studentPrev').onclick = () => {if (page > 1) {page--; return load();}};
    element('studentNext').onclick = () => {page++; return load();};
  }
  return {init, load};
})();
