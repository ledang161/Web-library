# Kết quả kiểm chứng thư viện — 12/12/2026

## Đợt kho khởi tạo — kết quả mới nhất

**Clone sạch từ GitHub đã kiểm chứng:** mã nguồn 1785b119d0d71aba102b6e2f7534cf70f6997c91 trên codex/modern-library-ui. Trong thư mục tạm mới, npm ci đạt (audit 0), migrate đạt, seed 100/442 và chạy lại thêm 0; Express phục vụ HTML mới, API/MySQL, CSS/JS/font/minh họa thành công, Admin chưa đăng nhập bị chặn. npm test tại bản clone đạt **24/24**, không bỏ qua, khoảng 92 giây; gồm 84 trường hợp layout. Không copy .env hoặc backup thật vào clone; kết nối kiểm thử truyền qua biến môi trường, database mới đã được dọn sau kiểm chứng. Bản clone không làm thay đổi mã nguồn hoặc database vận hành.

**Kiểm live trên database chính:** duyệt đủ 100 đầu bằng Chromium, 62 bìa nguồn/38 minh họa, 0 ảnh hỏng, 0 request thất bại, 0 pageerror hoặc CSP error; đã sửa host redirect archive.org/*.archive.org cho ảnh. Admin cũ đăng nhập, dashboard 100/442, đăng xuất và API xác nhận user=null. Chỉ đọc kho, không tạo giao dịch. Ảnh tại test-results/catalog-live/{home,grid,list,detail,admin,mobile}.png; CBTV với bộ seed ở test-results/dataset/librarian-dashboard.png (tài khoản test/DB riêng).

- npm test đạt **24/24**, 0 fail/skip, khoảng 59 giây; MySQL thật và Chromium. Sau chỉnh vị trí thông báo dữ liệu mẫu, chạy lại test:layout đạt **84/84**, 0 lỗi bố cục. npm audit: **0 vulnerabilities**. Không có build/bundler.
- Seed database sạch: 100 đầu/442 bản; chạy lại thêm 0, không ghi đè mô tả chỉnh tay. Hai seed đồng thời chỉ thêm một bộ. Trùng mã bản ở cuối lần nhập rollback toàn bộ và giữ sách người dùng thêm. Kiểm checksum/nguồn/URL, tìm tiếng Việt không dấu/ISBN, grid/list, phân trang/chi tiết, dashboard đúng 100/442.
- Bài browser dataset chủ động trả 404 cho nguồn ảnh ngoài để kiểm toàn bộ fallback cục bộ; không dùng kết quả này để tuyên bố đã kiểm chứng nguồn ảnh thật. Giao dịch/API MySQL vẫn chạy thật. Ảnh test tại test-results/dataset; kiểm live tại test-results/catalog-live.
- Backup trước seed đã phục hồi và đối chiếu thành công: %USERPROFILE%\.uniborrow-backups\library-1797752853981.backup.json. Sau seed cũng kiểm chứng: library-1797753057932.backup.json trong cùng thư mục riêng. Không nằm trong Git.
- Database phát triển: 100 đầu, 442 bản, 4 tài khoản, 0 loans và 0 phiếu. Đối chiếu mọi hàng có trước seed (trừ vòng đời sessions) giữ nguyên, không thêm lịch sử giả hoặc sửa schema sau migration 003. Seed chạy lần hai thêm 0.
- Máy chủ mã mới kiểm tra qua http://localhost:3001, giữ nguyên .env/domain/hosts. Automatic approval review chặn lệnh dừng/khởi động lại tiến trình cổng 80 với lý do blocked by policy; không thay tiến trình đó. Cổng 80 vẫn truy cập được bằng localhost nhưng cần người dùng khởi động lại để nhận backend mới.



## Lần kiểm chứng mới nhất — Modern University Library

Nhánh `codex/modern-library-ui`, nền `ed26c86`; chưa commit/push giao diện mới. `npm test` cuối đạt **23/23**, 0 fail/0 skip, khoảng 46 giây. Chạy với MySQL thật và Chromium, dữ liệu giả chỉ trong database `uniborrow_test_*`. Không có bước build vì HTML/CSS/JS được phục vụ trực tiếp. `npm audit`: **0 vulnerabilities**.

- Hồi quy đầy đủ API và luồng lưu thông hiện có: auth/CSRF/quyền/ownership, quota/khóa/rollback, gia hạn/đặt trước/thu hồi/xếp giá và biểu mẫu.
- Test mới cho bìa: quyền/CSRF, nguồn và xác nhận quyền, MIME/magic bytes/file giả/SVG/ảnh quá lớn/pixel, chuẩn hóa WebP, rollback file, sửa/xóa metadata, backup/restore ảnh và hash, migration lặp giữ dữ liệu.
- Test giao diện mới: grid/list, lọc/sắp xếp/phân trang, tạo/sửa tài liệu kèm ảnh, preview, ảnh hỏng/fallback, đăng nhập/đăng xuất/điều hướng theo vai trò, bàn phím, khoản vô hạn và bộ lọc lịch sử. Thống kê chỉ tính dữ liệu thật, tách trả vật lý khỏi đóng khoản mất chưa thu hồi được bản.
- Layout **84 trường hợp**, 0 lỗi theo bộ kiểm tra: 1920×1080, 1536×864, 1366×768, 1280×720, 768×1024, 390×844, 360×800 × zoom Chromium thật 100/125/150% × khách/bạn đọc/CBTV/Admin. Có kiểm chữ dài, nhóm nút, khoảng cách và tràn trang; bảng rộng chủ động cuộn trong vùng riêng.
- Smoke test database vận hành: Admin cũ đăng nhập, mở form thêm tài liệu rồi đóng không lưu, đăng xuất. Đối chiếu toàn bộ cột dữ liệu gốc với backup trước UI giữ nguyên (ngoại trừ vòng đời session và bản ghi migration). Danh mục thực tế 0 tài liệu nên số bìa chính xác/đang dùng minh họa/chưa xác định đều 0.

Backup trước DDL đã phục hồi thử: `%USERPROFILE%\.uniborrow-backups\library-1797747661087.backup.json`; backup sau thay đổi cũng phục hồi thử: `%USERPROFILE%\.uniborrow-backups\library-1797750777584.backup.json`. Bốn cột ảnh là thay đổi schema duy nhất, không thêm bảng nghiệp vụ hoặc xóa dữ liệu. File backup không nằm trong Git.

Đo trang chủ cục bộ một lần: response 10 ms, DOM khoảng 40 ms, load khoảng 155 ms, 335.750 byte tải tài nguyên/24 request, không có request ngoài origin. Đây là số đo trên máy hiện tại với danh mục trống, không phải cam kết tốc độ Internet hoặc benchmark tải lớn. Kết quả nằm ở `test-results/modern/performance.json`.

Ảnh trước: `test-results/layout-before-modern/`; ảnh sau: `test-results/modern/`, `test-results/layout-after/`; kết quả ma trận ở `test-results/layout-after/results.json`. Ảnh có sách/dữ liệu dashboard là fixture kiểm thử, không phải dữ liệu vận hành. Tất cả kết quả này bị Git ignore. Trang chủ thật xem tại http://localhost; Windows hosts cho uniborrow.com chưa được đổi. Nguồn ảnh và giới hạn xem [GIAO_DIEN_HIEN_DAI.md](GIAO_DIEN_HIEN_DAI.md), [ASSETS.md](ASSETS.md). Các mục sau giữ làm lịch sử.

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

## Danh sách file trong đợt UI và kho

41 file thêm, 28 file sửa, 0 file xóa so với ed26c86. A = thêm, M = sửa. Không bao gồm dữ liệu riêng/backup/kết quả test.

```text
M	.env.example
M	.gitignore
M	AGENTS.md
M	HUONG_DAN_CHUYEN_MAY.md
M	README.md
M	app.js
M	db/schema.sql
A	docs/ASSETS.md
A	docs/DATASET.md
A	docs/GIAO_DIEN_HIEN_DAI.md
A	docs/KE_HOACH_UI_HIEN_DAI.md
M	docs/TIEN_DO.md
M	docs/api.md
M	docs/verification.md
A	lib/cover-images.js
M	lib/library-policy.js
A	lib/library-presentation.js
M	lib/library-service.js
M	package-lock.json
M	package.json
A	public/assets/fonts/LICENSE.txt
A	public/assets/fonts/be-vietnam-pro-latin-400-normal.woff2
A	public/assets/fonts/be-vietnam-pro-latin-500-normal.woff2
A	public/assets/fonts/be-vietnam-pro-latin-600-normal.woff2
A	public/assets/fonts/be-vietnam-pro-latin-700-normal.woff2
A	public/assets/fonts/be-vietnam-pro-latin-ext-400-normal.woff2
A	public/assets/fonts/be-vietnam-pro-latin-ext-500-normal.woff2
A	public/assets/fonts/be-vietnam-pro-latin-ext-600-normal.woff2
A	public/assets/fonts/be-vietnam-pro-latin-ext-700-normal.woff2
A	public/assets/fonts/be-vietnam-pro-vietnamese-400-normal.woff2
A	public/assets/fonts/be-vietnam-pro-vietnamese-500-normal.woff2
A	public/assets/fonts/be-vietnam-pro-vietnamese-600-normal.woff2
A	public/assets/fonts/be-vietnam-pro-vietnamese-700-normal.woff2
A	public/assets/icons/LICENSE.txt
A	public/assets/icons/sprite.svg
A	public/assets/images/cover-general.svg
A	public/assets/images/cover-reference_only.svg
A	public/assets/images/cover-specialist.svg
A	public/assets/images/cover-textbook.svg
A	public/assets/images/library-helsinki-640.webp
A	public/assets/images/library-helsinki-960.webp
A	public/assets/images/library-helsinki.webp
A	public/css/fonts.css
M	public/css/style.css
M	public/js/admin.js
A	public/js/catalog-ui.js
M	public/js/common.js
A	public/js/dashboard.js
M	public/js/library-ui.js
M	public/js/script.js
A	public/js/shell.js
M	routes/library.js
M	scripts/backup.js
A	scripts/collect-library-metadata.js
M	scripts/migrate.js
A	scripts/prepare-ui-assets.js
M	scripts/restore.js
A	scripts/seed-library.js
M	scripts/snapshot.js
A	seeds/document-copies.json
A	seeds/documents.json
A	seeds/selection.json
M	test/browser.test.js
A	test/covers.test.js
A	test/dataset.test.js
M	test/layout.test.js
A	test/ui-modern.test.js
M	views/admin.html
M	views/index.html
```
