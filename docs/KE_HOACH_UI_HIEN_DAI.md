# Nâng cấp giao diện Modern University Library

Thực hiện bởi duy nhất agent chính, tuần tự trong dự án UniBorrow hiện tại. Không commit/push khi chưa có yêu cầu xác nhận giao diện mới. Nhánh codex/modern-library-ui, nền ed26c86.

## Mục tiêu và kiến trúc

Giữ Express/CommonJS, MySQL, HTML/CSS/JS thuần và toàn bộ chính sách lưu thông. Dùng CSS tokens navy/blue, font Be Vietnam Pro lưu cục bộ và SVG Lucide. Tái sử dụng auth, API, dialog, component và biểu mẫu đang hoạt động. Cải thiện giao diện theo trang/vai trò, không nhân đôi nghiệp vụ.

## Trình tự và kiểm chứng

- [x] Đọc Git, nghiệp vụ, nguồn/API/schema; danh mục vận hành hiện 0 tài liệu, 4 tài khoản. Chụp baseline bằng MySQL riêng + Chromium, giữ ở test-results/layout-before-modern.
- [x] Sao lưu database vận hành và phục hồi thử trước mọi DDL; không seed giả vào vận hành.
- [x] Thiết kế dùng chung: tokens, font cục bộ, icon, layout, button, badge, card, form, modal, empty/loading/error/toast và điều hướng bàn phím.
- [x] Quản lý bìa: thêm duy nhất metadata ảnh cần thiết vào documents, migration lặp an toàn; upload JPEG/PNG/WebP, kiểm nội dung thật/giới hạn byte và pixel, re-encode WebP. Chỉ Admin/CBTV, CSRF. Fallback minh họa theo danh mục có nhãn; không tìm ngoài mỗi lần tải trang. Backup/restore bao gồm file bìa được tham chiếu.
- [x] Trang chủ/login/bạn đọc: hero có nguồn ảnh hợp lệ, tìm kiếm nổi bật, danh sách thật mới/phổ biến/sẵn sàng, hướng dẫn, tài khoản và tài liệu cá nhân có ngày còn lại/hạn vô hạn đúng.
- [x] Catalogue grid/list, lọc thật theo metadata đang có, phân trang; chi tiết bìa/biên mục/bản/quy định cho nhóm người dùng/tài liệu liên quan thật.
- [x] Cán bộ/Admin: sidebar, breadcrumb, bảng/card có thumbnail, thống kê thật và biểu đồ dễ đọc từ SQL; giữ nguyên thao tác nghiệp vụ và quyền.
- [x] Test API/MySQL thật cho upload, quyền/CSRF/file giả/quá lớn/rollback/migration/backup và thống kê; hồi quy nghiệp vụ; Playwright 7 kích thước x 3 zoom x 4 trạng thái truy cập, ảnh lỗi/fallback, keyboard, console/network.
- [x] Tài liệu sử dụng ảnh, nguồn/giấy phép, file thay đổi, kết quả test và giới hạn; để người dùng kiểm tra trước khi push.

## File và ranh giới

Sửa app.js, routes/library.js, scripts/migrate.js/snapshot.js/backup.js/restore.js, db/schema.sql; thêm lib/cover-images.js và lib/library-presentation.js. Chỉ bổ sung cột ảnh vào documents, không đổi bảng/chính sách lưu thông.

Sửa views/index.html/admin.html và public/css/style.css; thêm public/css/fonts.css, public/js/shell.js/dashboard.js, public/assets/{fonts,icons,images}; mở rộng library-ui.js/script.js/admin.js/common.js. Giữ ID và endpoint nghiệp vụ tương thích.

Kiểm thử mới trong test/; dữ liệu giả và upload kiểm thử dùng database mới uniborrow_test_* và thư mục tạm riêng. Không sửa output/, report-work/ hoặc upload/dữ liệu thật bằng fixture.

## Điểm cần chú ý

Danh mục hiện trống nên không có sách để tra bìa ISBN, không báo cáo đã thêm bìa chính xác khi chưa có tài liệu thật. Chuyên ngành lọc trên metadata từ khóa/học phần sẵn có, không tự bịa ngành hoặc thêm cột nghiệp vụ ngoài phạm vi. Với giảng viên, chi tiết chính sách phải phân biệt thuộc/ngoài bộ môn do CBTV xác nhận. Không dùng ngày giả cho khoản vô hạn. Ảnh thư viện chỉ minh họa, ghi nguồn và không nhận là ảnh Phenikaa.
