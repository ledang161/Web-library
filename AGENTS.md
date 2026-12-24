# AGENTS — UniBorrow thư viện

## Trạng thái hiện tại —24/12/2026

- UniBorrow có danh sách sinh viên được quản lý, không đăng ký công khai; Admin tìm tên/MSSV/email, phân trang và khóa/mở tài khoản. Sinh viên reader/student phải có liên kết students/student_accounts hoạt động; kiểm login, mỗi API và transaction tạo phiếu. Khóa thu hồi phiên, mở lại không phục hồi phiên cũ.
- Theo yêu cầu cuối cùng đã giữ100 sinh viên mô phỏng @phenika.edu.vn và hai Admin mới, chỉ gỡ tài khoản demo riêng được chỉ định. Không đánh đồng bộ100 sinh viên với tài khoản mang tên demo. Database chính hiện18 bảng/105 users/100 sinh viên/100 liên kết;100 đầu/442 bản, hồ sơ/thẻ mới mang nhãn mô phỏng. Không tự nhập/gỡ/reset hoặc suy diễn MSSV cho tài khoản khác.
- Các thao tác dữ liệu trước đây đều có backup/restore và thử lặp trên bản phục hồi. Backup, danh sách, CSV/TXT/Excel và mật khẩu bàn giao chỉ nằm ngoài Git; không đưa thông tin truy cập thật vào tài liệu phát hành.
- Chủ dự án hiện yêu cầu cập nhật GitHub. Cho phép commit/push mã nguồn đã kiểm thử lên repository hiện tại; không deploy Internet, không đưa database/credentials/artifacts cá nhân lên Git. Những ghi nhận cấm phát hành bên dưới là lịch sử trước yêu cầu hiện tại.
- Chỉ một agent chính thực hiện và tự review. Hướng dẫn: docs/STUDENT_ADMIN.md, STUDENT_DEMO.md, ADMIN_ACCOUNTS.md; kết quả: docs/verification.md.

## Ràng buộc

- Chỉ một agent chính trong chat hiện tại; tự thực hiện tuần tự. Không sub-agent, worker, background agent hoặc chat mới.
- Giữ tên UniBorrow, Node.js/Express CommonJS, MySQL và HTML/CSS/JS thuần. Không tự thêm email, tài liệu số, phí/phạt/thanh toán, liên thư viện, sách tặng hoặc Koha.
- Kiểm Git trước sửa, đọc BUSINESS_RULES.md và TIEN_DO.md. Chính sách đã chốt; không hỏi lại Q1–Q6.
- Chỉ commit/push/merge/deploy khi có yêu cầu. `output/` và `report-work/` là dữ liệu người dùng có sẵn chưa theo dõi; không tự sửa/xóa/commit.
- Không đưa `.env`, mật khẩu, cookie, PII hoặc backup vào Git/báo cáo.

## Trạng thái hiện tại

Đợt hiện tại trên codex/modern-library-ui, nền ed26c86. Chủ dự án đã cho phép nhập kho mô phỏng, commit/push và hợp nhất vào nhánh mặc định nếu kiểm thử/bảo mật đạt; không triển khai Internet. Đọc docs/GIAO_DIEN_HIEN_DAI.md, ASSETS.md và KE_HOACH_UI_HIEN_DAI.md khi tiếp tục. Các đoạn nhánh baseline bên dưới là ghi nhận đợt chuyển thư viện trước.

Nhánh `codex/phenikaa-library`, baseline `bf75677`. Người dùng đã xác nhận riêng xóa3 bảng/35 hàng và tác vụ đã hoàn thành. Xem LOAI_BO_THIET_BI.md để tra biên bản. KHÔNG hỏi lại cổng này, KHÔNG chạy lại tác vụ xóa lên database khác, không phục hồi chức năng legacy.

Database vận hành có16 bảng thư viện; giữ4 tài khoản/mật khẩu, đổi student→reader. Hồ sơ/thẻ cần xác minh thật; danh mục/bản tài liệu hiện trống, không seed giả vào vận hành. Backup trước chuyển nằm ngoài Git tại `%USERPROFILE%\.uniborrow-backups\approved-library-switch-1797074156900\before-switch-full.sql`, đã kiểm chứng phục hồi.

## Bất biến kỹ thuật

- MySQL session, cookie HttpOnly, CSRF, scrypt; quyền Admin/CBTV/reader và ownership. Không token trong localStorage.
- Quota tính mọi khoản `closed_at IS NULL`, kiểm lại khi giao dưới khóa bạn đọc. Approved không giữ bản.
- Gia hạn cộng3 ngày từ hạn cũ, chỉ chưa quá hạn, còn lượt, còn bản sẵn sàng và không đặt trước; CBTV kiểm thẻ và xử lý.
- Hoàn tất thu hồi mới giảm quota; bản chờ xếp giá, chỉ sẵn sàng sau xác nhận xếp giá nếu không có đặt trước/vấn đề. Mất/hỏng không tự cộng khả dụng.
- Transaction lưu thông dùng khóa checkpoint và khóa hàng; UNIQUE active_copy_id chống hai khoản mở cho cùng bản.
- Backup/restore theo db/schema.sql, hỗ trợ JSON/generated columns; thử phục hồi trước thay đổi database.
- Test dùng database mới `uniborrow_test_*`, dữ liệu giả chỉ dùng test. Không reset database vận hành.

## Điểm vào

Backend: app.js, routes/library.js, lib/library-service.js, lib/library-policy.js. Giao diện: views/index.html/admin.html; public/js/common.js, library-ui.js, script.js, admin.js, reports.js.

Lệnh: `npm start`, `npm run dev`, `npm run migrate`, `npm run backup`, `npm run create-admin`, `npm test`. Tài liệu: README.md, docs/api.md; kết quả thực tế trong docs/verification.md.

## Cấu hình nội bộ từ 13/12/2026

- `.env` riêng: PORT=80, HOST=127.0.0.1, APP_ORIGIN=http://uniborrow.com, APP_ORIGIN_ALIASES=http://localhost,http://127.0.0.1. Máy cài mới vẫn có thể dùng mặc định localhost:3000 trong .env.example.
- Hosts cần người dùng chạy scripts/configure-local-domain.ps1 bằng quyền Administrator; phiên hiện tại chưa ghi được (EPERM). Không coi resolver riêng của browser test là DNS hệ điều hành đã đổi. Khi chưa có hosts dùng http://localhost.
- Chi tiết docs/TEN_MIEN_VA_GIAO_DIEN.md; `npm run test:layout` dùng MySQL riêng và zoom thật Chromium, ảnh test-results/ bị ignore. Giữ API/redirect/tài nguyên cùng origin và cookie host-only; không mở CORS wildcard.

## Giao diện và ảnh bìa

- documents có 4 cột ảnh qua migration 003_document_covers, vẫn 16 bảng. Đã backup/restore thử trước DDL và đối chiếu hàng gốc không đổi. Danh mục vận hành lúc kiểm tra vẫn 0 tài liệu; không tạo sách để lấp giao diện.
- lib/cover-images.js kiểm bytes/MIME/nội dung/pixel rồi chuyển WebP; upload chỉ Staff + CSRF. COVER_STORAGE_DIR mặc định .uniborrow-data/covers (ignore); backup/restore gồm ảnh được tham chiếu. Không dùng URL ngoài để server fetch tự do.
- public/js/catalog-ui.js là catalogue/detail/cover editor; shell.js là nav/icon; dashboard.js là biểu đồ từ dữ liệu thật. Giữ ID/endpoint lưu thông, CSS tokens và font Be Vietnam Pro/Lucide cục bộ; nguồn ảnh ở ASSETS.md.
- Test mới: covers.test.js và ui-modern.test.js, dữ liệu/ảnh chỉ trong DB và thư mục tạm. Layout 7 kích thước x 3 zoom thật x 4 trạng thái truy cập = 84 case. Không đưa screenshot, upload hoặc backup vào Git.

## Kho khởi tạo được cho phép

- Đã nhập 100 đầu/442 bản vào database phát triển theo yêu cầu mới; 34 tiếng Việt, 66 tiếng Anh, 62 liên kết bìa/38 minh họa. Đây không phải kho Phenikaa thực tế. Các dòng ghi danh mục trống ở trên là lịch sử trước đợt seed. Không tự thêm giao dịch hoặc tài khoản giả vào vận hành.
- seeds/documents.json và document-copies.json; scripts/seed-library.js; docs/DATASET.md ghi nguồn/giới hạn. Seed chỉ INSERT, transaction + checkpoint, bỏ qua bản đã tồn tại, không sửa metadata/bản thủ công. Không tự seed khi start.
- Liên kết bìa chỉ cho phép HTTPS covers.openlibrary.org/b/id/ID-L.jpg?default=false. Không mirror/commit ảnh Open Library; upload cục bộ vẫn kiểm nội dung như trước. Backup giữ URL ngoài trong metadata, chỉ đóng gói ảnh local do hệ thống quản lý. Không mở server fetch tùy ý hoặc CORS wildcard.
- test/dataset.test.js kiểm MySQL seed lặp/đồng thời/rollback và UI; bài xác định fallback chủ động chặn nguồn ảnh, cần tách với kiểm chứng live nguồn ngoài. Không commit ảnh chụp chứa bìa chưa có quyền phân phối hoặc PII.

- Covers có thể redirect sang archive.org và các host con; CSP img-src cho phép đúng hệ host này, vẫn giữ script/style cùng origin và không mở CORS. Đã duyệt live 100/100 ảnh: 62 bìa nguồn +38 minh họa, không lỗi.
