# Giao diện Modern University Library của UniBorrow

Nhánh làm việc: codex/modern-library-ui, từ ed26c86. Chỉ agent chính thực hiện, người dùng đã cho phép phát hành GitHub kèm kho khởi tạo trong yêu cầu tiếp theo. Công nghệ và nghiệp vụ lưu thông được giữ nguyên.

## Thiết kế và các trang

Navy #142D4E, blue #2563EB, nền #F1F5F9, surface trắng; CSS tokens và nhịp khoảng cách 4/8px. Be Vietnam Pro được lưu cục bộ, đủ các subset tiếng Việt/Latin và weight 400/500/600/700. Icon SVG Lucide được đóng gói thành sprite cục bộ. Không gọi Google Fonts hay CDN icon trong mỗi lần mở trang.

- Trang chủ: ảnh không gian có nguồn rõ ràng, tìm kiếm nổi bật, danh mục và ba danh sách mới bổ sung/mượn nhiều/sẵn sàng từ dữ liệu thật, hướng dẫn đủ 8 bước, giờ phục vụ và nội quy.
- /login: bố cục ảnh + biểu mẫu, đăng ký/đăng nhập, hiện/ẩn mật khẩu, trạng thái gửi và lỗi; giữ session/cookie/CSRF. Sau đăng nhập dẫn bạn đọc về tài liệu của mình, Admin/CBTV về không gian quản lý.
- Tra cứu: grid/list, tìm kiếm, nhóm tài liệu, tác giả, nhà xuất bản, từ khóa/học phần, ngôn ngữ, kiểu tài liệu, năm, tình trạng, sắp xếp và phân trang. Bộ lọc chạy trên metadata thật trả từ API, không có bộ lọc giả. Chuyên ngành được tìm từ keywords/course_code đang có; không tạo thêm cột nghiệp vụ.
- Chi tiết: bìa 2:3, metadata, số bản/vị trí, mô tả gốc, chính sách nhóm bạn đọc, bản vật lý và tài liệu cùng danh mục thật. Phân biệt thời hạn giảng viên ngoài bộ môn với trường hợp vô hạn cần CBTV xác nhận. Không bịa tóm tắt hoặc phiên bản sách.
- Tài liệu của tôi: thống kê từ khoản mượn thật; lọc đang mượn, sắp hạn 3 ngày, quá hạn và đã thu hồi; thumbnail, thời gian còn lại/tiến trình, phiếu, đặt trước, lịch sử và gia hạn. Mốc “sắp hạn 3 ngày” chỉ là bộ lọc hiển thị, không sửa hạn hoặc chính sách. Khoản vô hạn không bị tạo hạn giả.
- Admin/CBTV: sidebar, breadcrumb, tìm bạn đọc, danh mục có thumbnail, bộ lọc/phân trang, dialog và thao tác nghiệp vụ cũ. Dashboard 9 chỉ số thật, trạng thái bản, nhóm bạn đọc, danh mục được mượn và lưu thông 30 ngày. Biểu đồ trả chỉ tính tiếp nhận thực tế hoặc xác nhận đã thu hồi trong xử lý sự việc; đóng khoản mà chưa nhận được bản không tự được tính là trả vật lý.

Loading skeleton, spinner khi gửi, toast có thể đóng, empty/error state, focus bàn phím, menu điện thoại dùng dialog, màu trạng thái và reduced-motion dùng chung. Sửa lỗi render lại catalogue khi ô tìm kiếm mất focus làm lần bấm Chi tiết bị bỏ qua. Không dùng line-clamp/overflow hidden để che tên dài.

## Quản lý ảnh bìa

Trong **Thêm/Sửa tài liệu**, chọn file ảnh nếu muốn, ghi nguồn, nội dung thay thế, loại ảnh và xác nhận quyền sử dụng. Khi tạo mới, thông tin tài liệu được lưu trước ảnh; nếu ảnh bị từ chối, thông báo cho biết tài liệu đã lưu và cho phép thử lại mà không tạo trùng.

Trong **Chi tiết → Quản lý ảnh bìa**:

1. Chọn JPEG, PNG hoặc WebP, tối đa 5 MB. Có xem trước và tên file.
2. Ghi nguồn/quyền sử dụng; phân loại đúng “bìa chính xác” hoặc “ảnh minh họa”. Không gắn bìa của sách/phiên bản khác.
3. Lưu để thêm/thay ảnh; có thể chỉ sửa nguồn/alt/loại khi đã có ảnh.
4. **Xóa ảnh bìa** có xác nhận và đưa về minh họa mặc định. Không xóa tài liệu, bản vật lý hoặc lịch sử mượn.

Chỉ Admin/CBTV được cập nhật. Backend kiểm cả quyền, CSRF, MIME, magic bytes, giải mã nội dung, giới hạn 24 triệu pixel và từ chối ảnh động/SVG/file giả. Sharp xoay theo hướng ảnh, thu nhỏ bên trong 900×1350 và mã hóa WebP; không cắt mất nội dung bìa. Trình duyệt dùng object-fit:contain, lazy loading và fallback cục bộ khi ảnh lỗi. Không nhận URL tùy ý để server tải ảnh và không tự tìm ảnh bên ngoài mỗi lần mở trang.

Migration 003_document_covers chỉ thêm bốn cột vào documents: cover_image_path, cover_image_source, cover_image_alt, cover_image_kind. Không đổi bảng/chính sách lưu thông. Đã thử nâng cấp lặp trên bản phục hồi database thật trước khi áp dụng; các hàng dữ liệu gốc giữ nguyên.

File upload mặc định nằm ở .uniborrow-data/covers, bị Git ignore; có thể cấu hình COVER_STORAGE_DIR riêng. URL phục vụ /media/covers/UUID.webp chỉ chấp nhận tên WebP do hệ thống quản lý. Metadata nằm trong MySQL. Không đưa upload/dữ liệu vận hành lên Git.

Backup JSON nay kèm ảnh được tham chiếu và hash; phục hồi kiểm tra dữ liệu/ảnh vào database mới, không ghi đè file khác đã tồn tại. Tương thích backup thư viện cũ chưa có assets; sau phục hồi cũ cần chạy migrate để bổ sung cột. Thiếu/hỏng file bìa khi backup sẽ báo lỗi để xử lý, không âm thầm tuyên bố backup ảnh đầy đủ.

## Ảnh bìa thực tế

Danh mục vận hành được kiểm tra lúc bắt đầu có **0 tài liệu**: 0 ảnh bìa chính xác đã bổ sung, 0 tài liệu thực tế dùng minh họa, 0 tài liệu chưa xác định ảnh. Không có sách/ISBN để tìm bìa; không thêm sách giả cho đẹp giao diện. Đã chuẩn bị 4 SVG minh họa danh mục, đều có nhãn minh họa; sẽ dùng khi tài liệu thật chưa có bìa. Ảnh trong các bài kiểm thử chỉ thuộc database uniborrow_test_*.

## Kiểm chứng và giới hạn

MySQL thật và Chromium: toàn bộ bộ test đạt 23/23, bao gồm hồi quy lưu thông, migration, upload/quyền/file giả/quá lớn, backup/restore ảnh, grid/list, lọc/phân trang, ảnh hỏng, lịch sử, vô hạn và keyboard. Ma trận 84 trường hợp: 1920×1080, 1536×864, 1366×768, 1280×720, 768×1024, 390×844, 360×800; zoom thật 100/125/150%; khách/bạn đọc/CBTV/Admin. Kết quả lần cuối xem verification.md.

Ảnh trước: test-results/layout-before-modern. Ảnh sau: test-results/modern và test-results/layout-after. Dữ liệu trên ảnh Admin/catalogue là fixture giả có tên kiểm thử, không phải thư viện đã có danh mục thật. Các ảnh này và kết quả test bị Git ignore.

Nguồn/giấy phép ở ASSETS.md. Domain/cookie/CORS được giữ theo TEN_MIEN_VA_GIAO_DIEN.md; khi Windows hosts chưa thiết lập, xem ngay qua http://localhost. Chưa triển khai Internet/HTTPS, chưa đo tải lớn hoặc xác nhận ảnh bìa cho những tài liệu chưa được nhập. Phân trang catalogue hiện chạy phía trình duyệt trên danh mục API, phù hợp quy mô hiện tại; không khẳng định hiệu năng danh mục cực lớn.

## Các file và component

Backend: app.js, routes/library.js, lib/cover-images.js, lib/library-presentation.js; bổ sung metadata vào lib/library-service.js, chỉ sửa khoảng trắng thông báo trong lib/library-policy.js.

Database/backup: db/schema.sql, scripts/migrate.js/snapshot.js/backup.js/restore.js; không thêm bảng nghiệp vụ mới.

Giao diện: views/index.html/admin.html; public/css/style.css/fonts.css; common.js, shell.js, library-ui.js, catalog-ui.js, dashboard.js, script.js, admin.js trong public/js. Component mới: BookCard/Cover, Detail, CoverEditor/Preview, Catalogue toolbar/pagination, Empty/Skeleton/Toast, Sidebar/MobileDrawer, StatCard/Trend/Bars, LoanProgress.

Assets: public/assets/fonts, icons, images; scripts/prepare-ui-assets.js tái tạo font/icon từ package cài đặt. package.json/lock thêm Sharp và các gói font/icon; asset cục bộ đã có nên ứng dụng không cần build trước khi chạy.

Test: covers.test.js và ui-modern.test.js mới; browser.test.js/layout.test.js mở rộng. Tài liệu/cấu hình: README, api, verification, TIEN_DO, AGENTS, .env.example, .gitignore và kế hoạch giao diện. Chưa sửa file Word báo cáo riêng hoặc output/report-work.

## Cập nhật kho sau đợt UI

Theo yêu cầu tiếp theo, đã bổ sung bộ seed 100 đầu thật theo nguồn thư mục/442 bản mô phỏng, 62 bìa liên kết Open Library và 38 minh họa. Không tạo tài khoản/lịch sử giả; tìm kiếm hỗ trợ không dấu ở API và UI. Không thêm migration sau 003 hoặc đổi chính sách. Kết quả danh mục 0 ở trên là mốc kiểm tra trước khi được cho phép nhập bộ seed. Xem DATASET.md và verification.md cho trạng thái mới nhất.
