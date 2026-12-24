# Tài khoản Admin và bảo toàn dữ liệu

Tạo Admin cho máy cài mới bằng npm run create-admin. CLI yêu cầu tên/email/mật khẩu, nhập mật khẩu ẩn hoặc qua biến môi trường của phiên; mật khẩu10–128 ký tự, lưu scrypt, INSERT-only. Nếu email đã có thì dừng, không đổi quyền hoặc mật khẩu. Không có mật khẩu mặc định trong mã nguồn.

Các Admin đã tạo trên máy hiện tại được giữ nguyên theo yêu cầu. Danh sách đăng nhập và mật khẩu được bàn giao riêng ngoài Git. Không sao chép chúng vào README, issue, PR hoặc ảnh chụp công khai. GitHub chỉ chứa mã nguồn/schema/test/tài liệu, không chứa users vận hành hay file Excel/TXT/CSV mật khẩu.

## Công cụ xử lý dữ liệu theo yêu cầu riêng

Các công cụ CLI dưới đây không được chạy tự động khi khởi động. Chúng yêu cầu đúng database đã cấu hình, backup/restore và đối chiếu trước/sau. Chỉ dùng khi chủ dự án yêu cầu đúng phạm vi:

- scripts/apply-student-management.js --database <DB_NAME>: thử migration004 lặp trên bản phục hồi, chỉ bổ sung schema lên chính; không seed/backfill.
- scripts/import-primary-students.js: nhập bộ100 từ demo qua transaction INSERT-only, không reset hàng đã chỉnh sửa.
- scripts/replace-demo-accounts.js --database <DB_NAME> --directory <PRIVATE_DIRECTORY>: thao tác gỡ bộ100 và tạo2 Admin cho yêu cầu lịch sử. Dừng nếu có lịch sử/tham chiếu/quyền thay đổi hoặc email trùng; kiểm FK, không xóa lịch sử, không tắt FK. Đây KHÔNG phải lệnh dành cho trạng thái hiện tại cần giữ100 sinh viên.
- scripts/restore-students-remove-demo.js --database <DB_NAME> --source-backup <TRUSTED_BACKUP>: khôi phục đúng100 sinh viên từ backup, giữ ID/hash, không ghi đè nếu ID đã có dữ liệu khác; chỉ gỡ tài khoản demo riêng được chỉ định nếu không có lịch sử. Thử/lặp trên bản phục hồi trước khi chạy chính.

Trạng thái cuối cùng giữ100 sinh viên @phenika.edu.vn và hai Admin mới, không giữ tài khoản demo riêng đã được yêu cầu gỡ. Không suy diễn “bỏ demo” là xóa100 sinh viên. Backup và journal riêng vẫn do chủ dự án quản lý ngoài Git.
