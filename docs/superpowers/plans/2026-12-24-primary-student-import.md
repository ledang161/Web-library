# Nhập100 sinh viên mô phỏng vào chính theo yêu cầu mới

Yêu cầu trực tiếp hiện tại cho phép nhập100 sinh viên/tài khoản mô phỏng vào database chính; đây là ngoại lệ đã được chủ dự án cho phép cho lần nhập này. Một agent chính, không commit/push, không sửa output/report-work hay .env.

- [x] Test RED→GREEN cho quyền chọn chính rõ ràng và nguồn100, kiểm trùng MSSV/email, chỉ thêm/bảo toàn hàng cũ, seed lặp0.
- [x] Giữ seed demo mặc định từ chối chính. Công cụ nhập riêng yêu cầu đúng DB_NAME chính + source demo + thư mục riêng ngoài Git. Dùng lại danh sách tên/MSSV/email mô phỏng, tạo ID/mật khẩu mới; xung đột thì sinh lại MSSV đúng công thức. Không sao chép các tài khoản khác trong demo.
- [x] Sao lưu chính và restore đối chiếu; thử nhập + nhập lặp trên bản phục hồi, kiểm hàng cũ. Sau đó transaction INSERT-only trên chính, khóa002/004, journal mật khẩu sync trước commit, đối chiếu mọi hàng gốc/lịch sử sau nhập và nhập lặp.
- [x] Kiểm100 tài khoản chính qua HTTP server kiểm chứng MySQL chính, Chromium; live localhost đăng nhập/đăng xuất. Không tạo giao dịch thử vào chính. Cập nhật hồ sơ/hướng dẫn, CSV BOM và mật khẩu riêng; không in mật khẩu trong chat/tài liệu.
- [x] Chạy toàn bộ suite, self-review và bàn giao counts/DB/link/path, giữ nguyên thay đổi chưa commit trước đó.

Hoàn tất: full suite30/30 và84 layout; test nhập2/2 với lịch sử không rỗng; main backup library-1798082495904.backup.json restored + rehearsal seed/repeat passed. Main inserted100, regenerated0, repeat0, original rows preserved; users104/students100/links100. HTTP100/100 + Chromium trên server kiểm chứng và live localhost thành công, reader403 Admin API. CSV BOM100; password Git scan0/109. Self-review, không sub-agent/commit/push.
