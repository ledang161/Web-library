# Quản lý sinh viên cho Admin trên database chính

Một agent chính thực hiện tuần tự theo yêu cầu trực tiếp, không commit/push, không đổi công nghệ/nghiệp vụ; giữ thay đổi chưa commit từ đợt trước. Không seed dữ liệu mô phỏng vào database chính.

- [x] Test RED MySQL/Chromium: tìm tên không dấu/MSSV/email, phân trang; Admin only, CSRF, dữ liệu tối thiểu; khóa/mở, thu hồi phiên, không đổi mật khẩu; CBTV không thấy UI.
- [x] API GET /api/students và PATCH /api/students/:id/status; trạng thái bool rõ ràng, khóa checkpoint + hàng, nhật ký; chỉ reader/student hợp lệ. Khóa/mở đồng bộ hai cờ, thu hồi phiên khi đổi trạng thái.
- [x] Section Admin với tìm kiếm, MSSV/email/trạng thái, xác nhận khóa/mở, empty/error/loading và bảng cuộn trên mobile. Không có sửa MSSV/liên kết/nhóm.
- [x] Chạy toàn bộ suite và self-review. Backup database chính ngoài Git, restore đối chiếu và migration 004 lặp trên bản phục hồi trước khi chỉ áp dụng DDL bổ sung lên chính; không sửa bản ghi cũ.
- [x] Chạy bản chính trên loopback, kiểm smoke thực tế, cập nhật docs/kết quả và bàn giao. Nếu chính chưa có danh sách sinh viên, hiển thị trạng thái trống; không suy diễn MSSV hoặc nhập bộ100 demo.

Quyết định: yêu cầu hiện tại cho phép thay đổi database chính cho tính năng quản trị, không tự coi là yêu cầu chuyển100 tài khoản mô phỏng sang vận hành. Các quyền sinh viên cũ không đủ liên kết sẽ bị chặn đúng chính sách đã triển khai; giữ nguyên tài khoản/hồ sơ để quản trị xác minh thật.

Kết quả: test RED→GREEN, npm test28/28 (84 layout cases), targeted2/2; main backup library-1798081822664.backup.json restored/rehearsed then additive004 applied, all original rows preserved. Main18 tables/4 users, students/accounts0. Main server26160 on127.0.0.1:80; smoke401 roster/404 signup; demo reloaded on3002 preserving100 demo students. Self-review only, no commit/push/delegation.
