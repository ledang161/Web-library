# Quản lý sinh viên dành cho Admin

Trong /admin, chọn **Quản lý sinh viên**. Nhập họ tên có/không dấu, MSSV hoặc email rồi chọn Tìm kiếm; lọc trạng thái và phân trang20 hàng. Bảng hiển thị tên/MSSV/email/trạng thái/thao tác và cuộn ngang trong vùng riêng trên điện thoại. CBTV không thấy mục này; backend chặn CBTV và bạn đọc.

Khóa hoặc Mở lại tài khoản đều yêu cầu xác nhận và cập nhật cả students.is_active/student_accounts.is_active. Đổi trạng thái thu hồi phiên; sinh viên phải đăng nhập lại. Không đổi mật khẩu/MSSV/email/liên kết/nhóm/thẻ/lịch sử. Mở lại vẫn cần hồ sơ/thẻ/quota/tồn kho hợp lệ để mượn. Sinh viên thiếu liên kết hoặc liên kết khác reader/student không có nút xử lý; API trả409.

- GET /api/students?q=&status=&page=1: Admin only; q tối đa100 ký tự, status rỗng/active/inactive; trả {items,total,page,pageSize:20}. Ký tự %, _ và ! được tìm như ký tự thường. Không trả mật khẩu/token.
- PATCH /api/students/:id/status: Admin+CSRF, chỉ nhận {is_active:boolean}. Transaction khóa checkpoint/hàng, thu hồi sessions và ghi loan_events với actor/ID/trạng thái trước/sau, không ghi mật khẩu/tên/email. Lệnh lặp trả changed=false, không nhân đôi nhật ký; khóa vẫn thu hồi phiên nếu còn.
- 401 chưa đăng nhập,403 sai quyền/CSRF,400 đầu vào sai,404 không có sinh viên,409 liên kết không hợp lệ.

Trang không thêm tài khoản, sửa MSSV/liên kết/nhóm hoặc reset mật khẩu. Bộ100 hiện tại là mô phỏng phục vụ đồ án, không phải danh sách chính thức. Xem STUDENT_DEMO.md về dữ liệu và ADMIN_ACCOUNTS.md về công cụ vận hành. Không tự chạy lại thao tác gỡ/nhập theo lịch sử.
