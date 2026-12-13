# Kết quả kiểm chứng thư viện — 12/12/2026

**Kiểm tra trước phát hành GitHub ngày 13/12/2026:** chạy mới npm test, 21/21 đạt, không bỏ qua; npm audit 0 vulnerabilities; kiểm tra cú pháp 24 file JavaScript đạt. Dự án phục vụ HTML/CSS/JavaScript trực tiếp nên không có script build. Đã rà soát cả file tracked và file mới để loại thông tin đăng nhập/dữ liệu cá nhân; các email/mật khẩu cố định trong kiểm thử là dữ liệu giả, không phải tài khoản vận hành. Chi tiết commit/push được xác nhận bằng lịch sử Git, không suy ra từ kết quả kiểm thử.

**Lần kiểm chứng mới 13/12/2026:** `npm test` 21/21 đạt, gồm MySQL và Chromium; `npm audit` 0 vulnerabilities. Ma trận 72 trường hợp layout ở 6 kích thước × 3 zoom thật × 4 trạng thái truy cập đạt; localhost alias và tên miền mới đăng nhập/logout/CSRF hoạt động. Máy chủ thật hiện ở 127.0.0.1:80, cấu hình http://uniborrow.com; đã thử Admin hiện có và vô hiệu phiên sau logout. Windows hosts chưa đổi do thiếu quyền Administrator; truy cập ngay bằng http://localhost. Chi tiết và ảnh xem [TEN_MIEN_VA_GIAO_DIEN.md](TEN_MIEN_VA_GIAO_DIEN.md). Các kết quả dưới đây giữ làm lịch sử đợt nâng cấp trước.

Nhánh codex/phenikaa-library, baselinebf75677. Một agent chính, không sub-agent hoặc chat mới. Chưa commit/push/merge/deploypublic.

## Kết quả cuối

`npm test`: **19/19 đạt**, 0fail/0skip, khoảng25 giây ở lần cuối. Node24.21.0, MySQL8.0.46, Chromium thật. `npm audit`:0 vulnerabilities. Kiểm tra cú pháp vàgitdiffcheck đạt, chỉ cảnh báo chuyểnLF/CRLF củaGit.

- Unit chính sách: toàn bộ12 tổ hợp nhóm/loại được phép; nhómkhác tổng3; loại cấm; vídụquotaSV; hạnvôhạn; ngày nhuận; gia hạn từ hạn cũ vàchặnquá hạn/hết lượt/hết bản/đặt trước.
- MySQL thật: đăng ký/đăng nhập sai-đúng/logout, ngăn nâng quyền/CSRF/401/403/ownership; nhóm/thẻ/ngày thật/trùngmã; phiếu/tìmkho/giao/thu hồi/xếp giá; trảlặp/gia hạn/đặt trước/hủy/từchối; chuyểntrạngtháisai; quota qua nhiều phiếu đồngthời, tranhcùngbản, hoàn tác nhiều dòng; cạnhtranhduyệt/hủy; mất/hỏng/xửlý; quá hạn/riêngtư thông báo; thốngkêđếmphiếu; quyền CBTVtách bạn đọc; hạnngoài/trongbộmôn; dữ liệuJSON/generatedcolumnsbackup/restore.
- Migration: freshschema, chạy lặp không mất users; từchốixóa nếu thiếuinventory hoặc dữ liệuđã đổi; giữ users/password/sessions; chỉ bỏbảng cũ đúng tậpđược duyệt, không tạo lại khi chạy lần2.
- Chromium: signup/login, xácminhbạn đọc/thẻ,thêmđầu tài liệu/bản,phiếu,tìmkho,duyệt,giao,nhậntrả,thu hồi,xếp giá;gia hạn cóCBTVduyệt;đặt trước/hủy;thông báoquá hạn;ghi nhận/giải quyết hỏng; xemBM.01–05. Desktop và375px, không tràn ngang/không pageerror. Ảnh test-results/library-admin-mobile.png vàlibrary-reader-mobile.png.

## Chuyển đổi database vận hành

Cổng xóa đã được xác nhận trongchat. Đối chiếu lại từng hàng với fullSQL đã duyệt trước khi áp dụng; bản mới ngay trước khi chuyển đã phục hồi thử/soDDL/hàng5bảngkhớp. Sauđó thửmigrationtrênDBphục hồi trước, mớiápdụng thật.

Backup riêng: `%USERPROFILE%\.uniborrow-backups\approved-library-switch-1797074156900\before-switch-full.sql`.
SHA256: `a9d6fce269c1f71e3ce7b2ab046b4e143ed9ebb100d154feeb50a5d958a65e8c`.
Cùng thư mục có result.json vàapproved-inventory.json; khôngvào Git.

Đãbỏ equipment(3), borrow_requests(16), borrow_details(16), đúng35hàng. Giữ4tài khoản/password/ID/tên/email, đổi student→reader; giữ3hàngsessiontại thời điểm migration. Sauđó sessionvẫn đượccleanup/đăngxuất bìnhthường. Schema16bảng thư viện; dữ liệubiênmục/bản/loanshiệntrống. Khôngchuyểnthiết bịthànhsách/khôngseedgiảvàoDBthật.

Smokecheckvận hành: trangchủ200,documents200/danhsáchtrống,APIthiết bịcũ404,người chưa đăng nhậpAdmin401;Admincũđăng nhậpthànhcông,trangAdmin/stats/readers200 vàlogoutphiên kiểm chứng. Serverhiệnchạy http://localhost:3000.

## Mức độ đáp ứng8 bước

| Bước | Đã triển khai | Bằng chứng |
|---|---|---|
|1|Nhóm/thẻ hiệu lực, CBTV xác minh, log kiểm thẻ|API+UI/thẻ khóa/quyền|
|2|Biên mục/tra cứu/lọc/sắp xếp/bản/ĐKCB|Danh mục MySQL+Chromium|
|3|Phiếu online/nhiều bản/tại quầy, BM.01|API nhiều dòng+UI+in preview|
|4|Tìm/xác nhận bản vàbộmôn|API+UI, chặn thiếu/nhầm/bảnkhôngkhảdụng|
|5|Giao/quota toàn cục/ngàythực/hạntừng bản/vôhạn|Ma trận+MySQLconcurrency+UI|
|6|Tiếp nhận vật lý|API+UI|
|7|Thu hồi từng bản/gia hạn/mất-hỏng/quá hạn|API+UI+rollback|
|8|Chờ xếp giá→sẵn sàng/đặt trước|API+UI,chặn lặp/không tựcộngbảnmất|

## File và phạm vi thay đổi

- Backend giữ auth: app.js; thêm routes/library.js, lib/library-policy.js, lib/library-service.js.
- DB: db/schema.sql vàseed.sql; scripts/migrate.js,backup.js,restore.js; thêm scripts/snapshot.js.
- UI: views/index.html/admin.html; public/js/common.js/script.js/admin.js; thêm library-ui.js/reports.js; public/css/style.css.
- Test: integration.test.js/browser.test.js; thêm library-policy.test.js/library-migration.test.js/library-conversion.test.js.
- Tài liệu/cấu hình: README.md, HUONG_DAN_CHUYEN_MAY.md, AGENTS.md, docs/{NGHIEP_VU,BUSINESS_RULES,KE_HOACH_NANG_CAP,LOAI_BO_THIET_BI,TIEN_DO,api,implementation-plan,verification}.md; package.json/lockdescription.
- .env/database.js/lib/security.js/scripts/admin.js giữ nguyên. output/report-work của người dùng không bị sửa/xóa/commit.

## Giới hạn

Chưatesttải lớn/HTTPSproduction. Giao dịch tuần tự hóa bằngcheckpointlock phù hợpquy mô hiện tại. Biểu mẫuinHTMLthôngquatrìnhduyệt,không ký số. Dữliệuthậtvận hành chưa nhập; tài khoản cũ cầnCBTVxácminhthẻ. Khôngemailtựđộng/tài liệusố/thu phí/phạt/Koha/liênthư viện/sáchtặng. Khôngtuyênbốđãkiểm thửmọikếthợpngoàibộcaseđãliệtkê.


Bổ sung kiểm chứng cuối: quy trình phục hồi bản mất/hỏng đã được xử lý xong yêu cầu xác nhận thực tế và ghi căn cứ, chuyển chờ xếp giá, chặn người không có quyền và chặn thao tác lặp. Gia hạn không được chấp thuận nếu đầu tài liệu đã ngừng lưu thông.

Backup schema thư viện đang dùng sau chuyển đổi đã được phục hồi thử thành công: `%USERPROFILE%\.uniborrow-backups\library-1797074773813.backup.json`. Đây là bản phục hồi dùng với scripts/restore.js hiện hành, khác fullSQL trước chuyển đổi chỉ dành khôi phục sự cố.
