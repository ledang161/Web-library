# Sinh viên mô phỏng và công cụ dữ liệu

“Dữ liệu mô phỏng phục vụ đồ án, không phải danh sách sinh viên hoặc tài khoản email chính thức của trường.”

## Cấu trúc và công thức

Migration004 thêm students(id,full_name,student_number,enrollment_year,is_active,seed_key) và student_accounts(id,student_id,user_id,is_active). MSSV CHAR(9) UNIQUE, CHECK9 chữ số và năm phù hợp; liên kết UNIQUE/FK hai phía tới students/users. users giữ tên/email/password scrypt/role; hồ sơ reader/student và thẻ vẫn theo kiến trúc cũ. Không có hệ đăng nhập thứ hai.

Tên sinh ngẫu nhiên từ tổ hợp tên Việt, không lấy danh sách người thật. MSSV mặc định2026+5 chữ số ngẫu nhiên, giữ số0 đầu. Email=tên cuối+chữ đầu họ/các tên đệm theo thứ tự+7 số cuối MSSV+@phenika.edu.vn. Chuẩn hóa chữ thường, bỏ dấu, đ→d, bỏ ký tự ngoài a–z. Ví dụ Nguyễn Văn An/202612345 thành annv2612345@phenika.edu.vn. Trùng thì sinh lại phần số MSSV, không thêm hậu tố email. Không tạo hộp thư hoặc gửi email.

Mật khẩu ngẫu nhiên24 byte/32 ký tự base64url, scrypt hiện có. Hồ sơ/thẻ mới mang nhãn mô phỏng; thẻ DEMO-SV hợp lệ không thay thế bước CBTV kiểm thẻ khi giao sách. Không tự tạo giao dịch.

## Demo riêng

Database phải tồn tại, có tiền tố uniborrow_test_ hoặc uniborrow_demo_, khác DB_NAME chính. Không đổi .env để lách kiểm soát. Thư mục bàn giao phải ngoài repository, gắn với một database.

```powershell
npm run demo:prepare -- --database <DEMO_DATABASE> --directory <PRIVATE_DIRECTORY>
npm run seed:students -- --database <DEMO_DATABASE> --directory <PRIVATE_DIRECTORY>
npm run demo:students -- --database <DEMO_DATABASE> --port 3002
```

prepare backup/restore kiểm chứng trước migration/seed. CLI seed cũng backup/restore trước nhập. Transaction khóa002 rồi004;100 seed_key cố định giúp chạy lại bỏ qua, không sửa tên/email/MSSV/mật khẩu/thẻ/cờ khóa/liên kết đã chỉnh. Không tự seed khi start. Script demo chỉ nghe127.0.0.1.

## Chính và khôi phục

Theo yêu cầu riêng, bộ100 đã được nhập vào chính và cuối cùng được khôi phục với đúng ID/hash/mật khẩu từ backup. Hai Admin mới giữ nguyên; chỉ tài khoản demo riêng được chỉ định đã gỡ. Không tự thêm/gỡ/reset ngoài yêu cầu.

```powershell
npm run import:students:primary -- --database <DB_NAME> --source-database <DEMO_DATABASE> --directory <PRIVATE_DIRECTORY>
npm run verify:students:primary -- --database <DB_NAME> --directory <PRIVATE_DIRECTORY>
```

Công cụ nhập chỉ chấp nhận đúng DB_NAME được chỉ định rõ; nguồn đủ100 đúng công thức. Backup/restore, nhập+lặp trên bản phục hồi rồi mới nhập chính; đối chiếu từng hàng cũ và số dòng lịch sử/danh mục. ID/mật khẩu mới khi nhập lần đầu, MSSV/email lấy nguồn nếu không trùng; chạy lại không reset dữ liệu. Khôi phục từ backup dùng công cụ riêng trong ADMIN_ACCOUNTS.md để giữ đúng hash cũ.

## Bàn giao riêng

- students.csv: UTF-8 BOM,5 cột STT/họ tên/MSSV/email/trạng thái, không mật khẩu.
- initial-passwords.json: mật khẩu ban đầu, không phải mật khẩu mới nếu chủ tài khoản đã đổi.
- credentials-<UUID>.json: journal riêng ghi và sync trước COMMIT để khôi phục file bàn giao nếu gián đoạn. Không công khai.
- File Excel/TXT tổng hợp tài khoản/mật khẩu: tạo riêng theo yêu cầu, lưu ngoài Git; không chứa tài khoản khác ngoài phạm vi bàn giao.

CSV/tổng hợp được xuất lại nguyên tử từ DB/journal, không reset mật khẩu. Không xóa journal để ép seed lại. Bảo quản thư mục riêng của tài khoản Windows; POSIX mode không thay Windows ACL.

Kiểm chứng100 đăng nhập dùng server tạm loopback với NODE_ENV=test (giới hạn200), đóng khi xong. Server thường vẫn giới hạn30 lần/15phút/IP. Chỉ xác thực bộ còn hoạt động; seed không mở lại tài khoản bị Admin khóa. Không in mật khẩu trong chat, tài liệu, ảnh hoặc kết quả kiểm thử.
