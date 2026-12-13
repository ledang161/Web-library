> Trạng thái mới: cổng xác nhận đã được chủ dự án thông qua, triển khai và chuyển DBđãhoànthành; xem TIEN_DO.md/verification.md. Danh sách bước dưới đây giữ như kế hoạch đã thực hiện. Không hỏi lại và không chạy lại tác vụ xóa.

# Kế hoạch triển khai UniBorrow thư viện

Cập nhật12/12/2026 trên nhánh `codex/phenikaa-library`, từ `bf75677`. Chính sách đã được chủ dự án xác nhận trong chat; xem BUSINESS_RULES.md. Không hỏi lại Q1–Q6. Cổng đang chờ duy nhất: xác nhận danh sách xóa trong LOAI_BO_THIET_BI.md. Tất cả bước do một agent chính tự thực hiện tuần tự.

## 1. Thay đổi so với dự thảo

Bỏ hoàn toàn phương án giữ thiết bị ở chế độ legacy. Không giữ equipment như catalog, không chuyển máy tính/máy chiếu/Arduino thành sách. Giữ phần dùng chung: tài khoản, auth/session/CSRF/scrypt, Express/pool/validation, kiểu phiếu nhiều chi tiết, transaction/khóa, giao diện xanh, dialog/loading/lỗi và biểu mẫu.

Kiểm tra mã và SQL thực tế xác nhận chỉ có5 bảng cũ. Không có bảng sách/bản sách/hồ sơ thẻ hay phiếu mượn sách. Tất cả16 phiếu là thiết bị. Chính vì vậy cần xóa bộ dữ liệu cũ đã liệt kê thay vì bịa biên mục hoặc tồn sách. Schema thư viện bắt đầu trống danh mục cho nhập dữ liệu thật, không seed giả vào database đang vận hành.

## 2. Đối chiếu8 bước

| Bước | Phần hiện có có thể tái sử dụng | Phần cần triển khai |
|---|---|---|
|1.Thẻ|Auth, quyền, ownership|Hồ sơ bạn đọc, nhóm được CBTV xác minh, thẻ/ngày/trạng thái, log trình và kiểm thẻ|
|2.Tra cứu|UI cards/detail/filter, truy vấn có tham số|Biên mục tên/tác giả/ISBN/ISSN/mã bản/từ khóa/DDC/Cutter/học phần/XB/ngôn ngữ/vị trí, tìm/lọc/sắp xếp|
|3.Phiếu|Mô hình header/details và nút xác nhận|Phiếu tài liệu nhiều đầu, BM.01, kênh online/tại quầy, xác nhận người yêu cầu/cam kết|
|4.Tìm kho|Luồng duyệt|Tiếp nhận và xác nhận từng bản tìm thấy, kiểm tình trạng/khả dụng, không coi approved là đã giao|
|5.Cho mượn|Transaction/khóa và chống lặp|Ngày giao, hạn từng bản theo ma trận, khóa quota bạn đọc qua mọi phiếu, xác nhận bộ môn/thẻ/nhận sách|
|6.Tiếp nhận trả|UI hành động quản trị|Trả từng bản, thời điểm tiếp nhận vật lý; không tự đưa vào khả dụng|
|7.Thu hồi/gia hạn/vi phạm|Validation và lịch sử|Hoàn tất thu hồi, log gia hạn+3 từ hạn cũ, điều kiện chưa quá hạn/còn bản/không đặt trước, mất/hỏng không tự cộng kho|
|8.Xếp giá|Chưa có|Chờ xếp giá, xác nhận vị trí, sẵn sàng hoặc chờ phục vụ đặt trước, audit và chống lặp|

Bổ sung đặt trước riêng, quá hạn theo ngày Việt Nam, thông báo web riêng tư, lịch sử mọi bản và báo cáoBM.01–05. Không email tự động, file số, phí/phạt/thanh toán, liên thư viện, sách tặng hoặc Koha.

## 3. Cấu trúc database mục tiêu

Tên dưới đây là thiết kế sẽ được cụ thể hóa bằng migration sau xác nhận xóa:

- `users` giữ tài khoản/ID/password; role quản trị/CBTV/bạn đọc độc lập reader_type. Chuyển student→reader với đầy đủ log migration, không tự nâng quyền.
- `sessions` giữ cơ chế và FK hiện có.
- `reader_profiles`, `library_cards`, `card_checks`: mã bạn đọc/đơn vị/lớp/bộ môn/nhóm đã duyệt, thẻ hiệu lực và xác nhận người/thời điểm.
- `documents`: đầu tài liệu và thông tin biên mục, nhóm chính sách, cờ không mượn về nhà; không quantity thiết bị.
- `document_copies`: mãĐKCB duy nhất, đầu tài liệu, kho/giá, trạng thái vật lý/lưu thông. Khả dụng lấy từ bản, không số tổng sửa tùy ý.
- `library_requests`, `library_request_items`: phiếu BM.01 và nhiều tài liệu, nguồn online/tại quầy, snapshot cần in; không equipment_id.
- `loans`: từng bản, người mượn, phiếu/dòng, ngày giao/hạn/thu hồi, số lần gia hạn, policy snapshot, cờ thuộc bộ môn do CBTV xác nhận; due_date NULL chỉ khoản vô hạn đã được phép.
- `loan_events`, `renewal_requests`: audit không ghi đè; hạn cũ/mới, người/ngày xử lý.
- `reservations`: hàng chờ đầu tài liệu, người/thời điểm/trạng thái/bản được phân công; không tự thêm thời hạn giữ chỗ.
- `incidents`: mất/hỏng/vi phạm, ghi nhận và kết quả thủ công có audit; không công thức tiền phạt.
- `notices`, `notice_items`: thông báo web, snapshot danh sách/hạn phản hồi/BM.04–05, quyền xem.
- `schema_migrations`: checkpoint/version migration, tránh chạy lại phần xóa hoặc tạo trùng.

Ràng buộc DB/FK/index hỗ trợ: mã thẻ/ĐKCB duy nhất; một khoản chưa kết thúc cho một bản; loans(user_id,state,due_date), reservations(document_id,status); dữ liệu ngày/số lần hợp lệ. Khóa bạn đọc→phiếu→đầu tài liệu/bản theo thứ tự cố định để quota/đặt trước/gia hạn/giao/trả không đua. Thu hồi hoàn tất giảm quota; xếp giá sau đó mới tăng bản khả dụng, không gộp2 mốc.

`borrow_details`, `borrow_requests`, `equipment` hiện tại chỉ được bỏ sau cổng riêng. Chi tiết chính xác3+16+16 hàng, cột/FK/index/CHECK xem LOAI_BO_THIET_BI.md. Không giữ chúng như kho lịch sử cho website.

## 4. File sửa và thêm

| File/nhóm | Công việc |
|---|---|
|app.js|Giữ khởi động/auth/middleware dùng chung; gỡ routes/helper thiết bị, nối routes thư viện và phân quyền CBTV/reader|
|database.js, lib/security.js|Tái sử dụng pool/scrypt/session/ngày; sửa tối thiểu khi cần, không thay nền tảng|
|routes/library.js (mới)|API hồ sơ/thẻ/danh mục/bản/phiếu/giao/trả/gia hạn/đặt trước/vi phạm/xếp giá/thông báo/báo cáo|
|lib/library-policy.js (mới)|Ma trận chính sách đã duyệt, quota toàn bộ khoản chưa hoàn tất, tính hạn/gia hạn|
|lib/library-service.js (mới)|Transaction/khóa, ghi khoản và sự kiện; không trộn SQL nghiệp vụ vào frontend|
|views/index.html, views/admin.html|Giữ khung/auth/style; thay khu vực thiết bị bằng thư viện, thêm màn hình CBTV và quản lý bạn đọc|
|public/js/script.js, admin.js, common.js; CSS|API mới, cards/forms/filter/lịch sử theo bản,8 bước, thông báo, dialog và mobile|
|db/schema.sql, db/seed.sql, db/migrations/*|Schema thư viện, migration kiểm soát; seed chỉ môi trường test/dev chủ động, không dữ liệu giả vận hành|
|scripts/migrate.js, backup.js, restore.js, admin.js|Version hóa và whitelist/FK mới, phục hồi thử, tương thích vai trò; không vô tình tạo lại bảng cũ|
|templates báo cáo/HTML in (mới)|BM.01–05 từ SQL thật, giới hạn quyền, trường không áp dụng không giả dữ liệu/chữ ký|
|test/integration.test.js, browser.test.js, test/library-*.test.js|Thay workflow/fixture thiết bị, giữ assertions an toàn dùng chung, test ma trận/quota/đặt trước/thu hồi|
|README.md, docs/api.md, HUONG_DAN_CHUYEN_MAY.md và tài liệu kiểm chứng|Chỉ hướng dẫn thư viện hiện hành; không tiếp tục mô tả dịch vụ thiết bị|
|AGENTS.md, NGHIEP_VU.md, BUSINESS_RULES.md, kế hoạch này|Cập nhật trạng thái/quyết định, không để phiên sau áp lại dự thảo legacy|

## 5. Trình tự thực hiện và điều kiện chuyển bước

1. **Đã làm:** kiểm Git/source/DB, cập nhật quyết định, inventory thiết bị. Branch riêng; không ghi đè file người dùng.
2. **Đã làm:** fullSQL backup ngoài Git và phục hồi thử DB riêng; DDL/hàng của5 bảng khớp. Đường dẫn/hash/kết quả trong LOAI_BO_THIET_BI.md. Chưa xóa dữ liệu gốc.
3. **Đang chờ:** chủ dự án xác nhận xóa đúng tập3 bảng cùng35 hàng (3+16+16). Không làm bước4 trước xác nhận.
4. Cài Chromium còn thiếu, kiểm baseline; viết test chính sách/migration trước thay đổi, kiểm chứng lỗi mong đợi. Triển khai schema/migration trên database phục hồi riêng; mở rộng backup/restore trước schema mới. Test giữ users/sessions nguyên vẹn và đúng tập xóa, khả năng chạy lại/phục hồi. Chưa áp lên vận hành ngay.
5. Cập nhật backend: quyền/hồ sơ/thẻ/danh mục/bản trước; sau đó phiếu/tìm kho/giao; rồi trả/thu hồi/xếp giá; tiếp gia hạn/đặt trước/vi phạm/thông báo/báo cáo. Mỗi phần testMySQL riêng, đạt rồi chuyển phần tiếp.
6. Cập nhật frontend tương ứng, gỡ hẳn menu/ID/form/API thiết bị; xác nhận trong trang, loading/empty/error và mobile. Mỗi bản có hạn và trạng thái riêng, không dùng hạn phiếu che khác biệt.
7. Kiểm tra full trên DB riêng: đủ4 nhóm×loại, ví dụ quota sinh viên đã duyệt, nhiều phiếu cạnh tranh quota, một bản không hai người, giao/trả/gia hạn/đặt trước đồng thời, rollback, hạnNULL, gia hạn quá hạn bị chặn, trả từng phần/hỏng/mất/xếp giá lặp, quyền và báo cáo.
8. Cửa sổ chuyển vận hành: dừng ghi backend cũ, so inventory với tập đã duyệt, backup mới+phục hồi thử, áp migration (không coiDDL rollback nhưDML), khởi động code mới. Nếu có bản ghi mới ngoài tập, dừng hỏi phần chênh lệch. Không DROP DATABASE hoặc reset hệ thống.
9. Chạy kiểm thử/smoke vận hành, kiểm schema/API/seed không còn thiết bị, đối chiếu đủ8 bước và biểu mẫu; sửa lỗi và chạy lại. Báo file, migration, kết quả và hạn chế; không tự commit/push/merge.

## 6. Trạng thái kiểm chứng và còn việc

Lần baseline gần nhất trước đợt này: npmtest11/12 mục đạt; mụcChromium thiếu executable1254. Chưa có kiểm thử thư viện mới vì chưa triển khai. Không dùng kết quả cũ để khẳng định nâng cấp đã hoàn thành. Không thay nội dung PDF thành quyền xóa; chỉ lệnh xác nhận sau danh sách cụ thể mới mở cổng.

Các tài liệu cũ README/API/bàn giao vẫn mô tả chương trình đang chạy cho tới khi chuyển đổi được duyệt và hoàn tất; sẽ cập nhật đồng bộ lúc triển khai, không giả rằng nghiệp vụ cũ đã bị loại bỏ ngay bây giờ.
