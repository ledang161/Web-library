# Trạng thái UniBorrow —24/12/2026

Đã hoàn thiện danh sách sinh viên được quản lý, bỏ đăng ký công khai và thêm quản trị sinh viên cho Admin. Giữ Express/CommonJS, MySQL, HTML/CSS/JS thuần và các nghiệp vụ đã chốt trong BUSINESS_RULES.md.

- Migration004 thêm students/student_accounts; schema18 bảng. Sinh viên phải có liên kết/trạng thái hợp lệ khi login và mỗi API; phiên không còn điều kiện bị thu hồi. Kiểm lại khi tạo phiếu trong transaction; không bỏ thẻ/quota/kho.
- Admin tìm tên/MSSV/email, lọc/phân trang, khóa/mở hai cờ hoạt động, thu hồi phiên và lưu nhật ký bằng ID. CBTV/bạn đọc không được quản trị danh sách.
- Theo yêu cầu cuối cùng, database phát triển chính có100 sinh viên mô phỏng và hai Admin mới được giữ nguyên, chỉ gỡ tài khoản demo riêng được chỉ định. Tổng105 users/100 links,100 đầu/442 bản. Không đồng nhất địa chỉ @phenika.edu.vn với tài khoản mang tên demo.
- Thao tác nhập/gỡ/khôi phục đã backup/restore và thử trên bản phục hồi, có đối chiếu hàng hiện có; không ghi đè tài khoản/nhóm/hash hay lịch sử. Mật khẩu và file danh sách/Excel bàn giao ở ngoài repository, không công khai.

Yêu cầu hiện tại là cập nhật mã nguồn lên GitHub sau kiểm thử; không triển khai Internet hoặc đồng bộ database. Một agent chính tự thực hiện/self-review, không sub-agent. Tài liệu sử dụng: STUDENT_ADMIN.md, STUDENT_DEMO.md, ADMIN_ACCOUNTS.md; kiểm chứng: verification.md.
