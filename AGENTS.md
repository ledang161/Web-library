# AGENTS — UniBorrow thư viện

## Ràng buộc

- Chỉ một agent chính trong chat hiện tại; tự thực hiện tuần tự. Không sub-agent, worker, background agent hoặc chat mới.
- Giữ tên UniBorrow, Node.js/Express CommonJS, MySQL và HTML/CSS/JS thuần. Không tự thêm email, tài liệu số, phí/phạt/thanh toán, liên thư viện, sách tặng hoặc Koha.
- Kiểm Git trước sửa, đọc BUSINESS_RULES.md và TIEN_DO.md. Chính sách đã chốt; không hỏi lại Q1–Q6.
- Không tự commit/push/merge/deploy. `output/` và `report-work/` là dữ liệu người dùng có sẵn chưa theo dõi; không tự sửa/xóa/commit.
- Không đưa `.env`, mật khẩu, cookie, PII hoặc backup vào Git/báo cáo.

## Trạng thái hiện tại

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
