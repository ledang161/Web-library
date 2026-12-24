# Kiểm chứng phát hành GitHub —24/12/2026

## Kết quả cuối

- npm test: **31/31 đạt,0 fail/skip**,87,40 giây sau cập nhật mysql2; MySQL thật và Chromium. Ma trận84 trường hợp vai trò/viewport/zoom đạt,0 lỗi bố cục.
- Kiểm cú pháp29 file JavaScript thay đổi:0 lỗi. git diff --check: không có lỗi khoảng trắng.
- npm audit: **0 vulnerabilities**. Nâng mysql2 từ3.24.5 lên3.27.0 và cập nhật package-lock. Advisory đã đối chiếu: [GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9). Bản cũ có lỗi escaping khi dùng NO_BACKSLASH_ESCAPES; không đổi cấu hình SQL máy vận hành trong đợt phát hành.
- Rà soát113 file ứng viên: không có mật khẩu bàn giao, hash mật khẩu thực tế, giá trị môi trường bí mật hoặc email cá nhân của tài khoản đang dùng. Kiểm lại riêng phần staged trước commit. .env, backup, uploads, dữ liệu MySQL, Excel/TXT/CSV tài khoản và ảnh kiểm thử không phát hành.

## Phạm vi đã kiểm

Không đăng ký công khai ở HTML/JS/API; POST cũ404 và không tạo users. Fixture test ghi SQL vào DB test riêng, không có endpoint bí mật. Sinh viên chỉ đăng nhập khi liên kết/hồ sơ/trạng thái hợp lệ; khóa/mất liên kết thu hồi phiên, mở lại không hồi sinh phiên cũ. Admin/CBTV/faculty/researcher/other vẫn đúng quyền.

Admin tìm tên không dấu/MSSV/email, lọc và phân trang20; GET/PATCH chỉ Admin, CSRF và boolean nghiêm ngặt, từ chối sửa role hoặc xử lý liên kết sai. Khóa/mở trong transaction, giữ mật khẩu và ghi nhật ký không lặp. Chromium kiểm xác nhận/hủy, mobile không tràn trang và CBTV không thấy mục quản trị.

Seed100 kiểm MSSV/email đúng công thức,0 trùng, FK/CHECK/UNIQUE, rollback, đồng thời, chạy lặp không reset tên/hash/thẻ/cờ khóa. Kiểm source import va chạm MSSV/email và bảo toàn lịch sử không rỗng; công cụ gỡ từ chối lịch sử/tham chiếu hoặc email trùng. Backup/restore JSON/generated columns và ảnh được đối chiếu trong test.

Hồi quy lưu thông: thẻ/quota/tồn kho, khóa/rollback/ownership, tìm và giao bản, gia hạn+3 ngày từ hạn cũ, đặt trước/thu hồi/xếp giá, mất/hỏng/quá hạn/biểu mẫu. Giữ chính sách cho phép nộp phiếu trước khi CBTV xác nhận bản; kiểm kho/hạn mức tại bước giao.

## Trạng thái dữ liệu cục bộ đã bàn giao

Theo yêu cầu cuối cùng: giữ100 sinh viên mô phỏng và hai Admin mới, chỉ gỡ tài khoản demo riêng được chỉ định. Chính có18 bảng/105 users/100 sinh viên/100 liên kết,100 đầu/442 bản; dữ liệu và mật khẩu khác giữ nguyên. Đã kiểm100 tài khoản sinh viên qua HTTP và hai Admin qua Chromium/localhost sau khôi phục. Những thao tác dữ liệu này được backup/restore và thử lặp trên bản phục hồi trước khi áp dụng; không chạy lại khi phát hành GitHub.

Tài khoản/mật khẩu và file bàn giao chỉ ở máy chủ dự án, không nằm trong commit. Clone mới cần .env riêng, migrate, tạo Admin qua CLI và nhập dữ liệu theo hướng dẫn. Push mã nguồn không đồng bộ MySQL hoặc triển khai website.

Một agent chính tự thực hiện và tự review theo yêu cầu; không có review độc lập hoặc benchmark tải lớn. Hướng dẫn: STUDENT_ADMIN.md, STUDENT_DEMO.md, ADMIN_ACCOUNTS.md. Log, screenshot và audit JSON nằm trong thư mục bị ignore; không đính kèm dữ liệu riêng vào GitHub.
