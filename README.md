# UniBorrow — Quản lý thư viện tài liệu vật lý

Node.js/Express CommonJS, MySQL8 và HTML/CSS/JavaScript thuần. Nghiệp vụ dựa trên QT.03.TV.DV của Thư viện Phenikaa và các quyết định bổ sung của chủ dự án trong docs/BUSINESS_RULES.md.

Giao diện Modern University Library dùng font/icon cục bộ, catalogue grid/list, dashboard và quản lý ảnh bìa. Hướng dẫn chi tiết: [Giao diện và ảnh bìa](docs/GIAO_DIEN_HIEN_DAI.md), [nguồn tài nguyên](docs/ASSETS.md). Kho khởi tạo có 100 đầu tài liệu thật theo nguồn thư mục công khai và 442 bản/vị trí mô phỏng đồ án; giữ nguyên quy trình thư viện. Xem [bộ dữ liệu và nguồn từng ấn bản](docs/DATASET.md).

## Cài đặt mới

Node.js24 (đã kiểm chứng24.21.0), MySQL8.0.46, npm11.19.0; Git và Workbench tùy môi trường. Tạo database UTF8 bằng Workbench:

Lấy mã nguồn từ repository hiện tại (không dùng shallow clone nếu muốn chạy đủ kiểm thử chuyển đổi lịch sử):

```powershell
git clone --branch main https://github.com/ledang161/Web-library.git
cd Web-library
```

```sql
CREATE DATABASE uniborrow CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

```powershell
npm ci
Copy-Item .env.example .env
# Sửa .env theo MySQL máy bạn trước bước tiếp.
npm run migrate
npm run create-admin
npm start
```

Truy cập http://localhost:3000. `npm run dev` tự tải lại backend. PORT và APP_ORIGIN phải khớp; NODE_ENV=development cho localhost. Production cần HTTPS, cookie Secure; TRUST_PROXY chỉ bật sau một reverse proxy tin cậy.

**Tên miền nội bộ mới:** máy phát triển hiện đặt `PORT=80`, `HOST=127.0.0.1`, `APP_ORIGIN=http://uniborrow.com`, alias `http://localhost,http://127.0.0.1` trong `.env` riêng. Cần chạy `scripts/configure-local-domain.ps1` bằng PowerShell Administrator một lần để Windows nhận tên miền; script sao lưu hosts trước khi thêm ánh xạ. Trong lúc chưa chạy, mở **http://localhost** (không kèm :3000). Không có DNS/hosting/HTTPS công khai. Cách cài lại, truy cập LAN và kết quả kiểm thử xem [Tên miền và giao diện](docs/TEN_MIEN_VA_GIAO_DIEN.md).

Không có tài khoản hoặc mật khẩu mặc định. CLI tạoAdmin mới, không ghi đè tài khoản đã có. `.env` không đưa lênGit. `npm run seed:library` nhập bộ 100 đầu/442 bản đã đóng gói, không cần gọi API thư mục; có thể bỏ qua nếu chỉ nhập kho thật. Mã bản/số bản/vị trí của bộ seed là mô phỏng, không phải tồn kho Phenikaa. Chạy lại không tạo trùng, không sửa dữ liệu đã biên tập hoặc tài khoản/lịch sử. Với database đang dùng, chạy `npm run backup` trước. Lệnh `npm run seed` cũ chỉ chuẩn bị schema; dùng `seed:library` để nhập danh mục.

Ứng dụng HTML/CSS/JavaScript thuần không có bước build hoặc bundler; Express phục vụ trực tiếp tài nguyên trong public/. Các kiểm tra trước phát hành là cú pháp JavaScript, kiểm thử MySQL/Chromium và npm audit.

## Sử dụng

- Không đăng ký công khai. Sinh viên đăng nhập bằng tài khoản được cấp và liên kết danh sách students/student_accounts đang hoạt động; CBTV vẫn xác minh hồ sơ/thẻ và áp dụng đầy đủ chính sách mượn. Admin/CBTV và các nhóm bạn đọc khác giữ quyền hiện có.
- Admin vào `/admin`, xác minh bạn đọc/thẻ; có thể cấp quyền CBTV cho tài khoản khác. CBTV được nghiệp vụ thư viện, không tự cấp quyền.
- Thêm đầu tài liệu, đầy đủ nhóm chính sách; mở **Chi tiết → Thêm bản tài liệu**, nhập ĐKCB/vị trí duy nhất. Một đầu có nhiều bản với tình trạng riêng.
- Bạn đọc tra cứu, thêm nhiều bản vào phiếu, đồng ý nội quy và gửi. Hoặc CBTV chọn bạn đọc và ghi phiếu tại quầy.
- CBTV **Tìm và xác nhận bản**, xác nhận thuộc bộ môn nếu áp dụng, **Duyệt**, rồi **Cho mượn** sau kiểm thẻ và bạn đọc kiểm nhận sách/nhận lại thẻ. Approved không giữ bản và không tính hạn mức.
- **Tiếp nhận trả → Thu hồi bình thường**: khoản kết thúc nhưng bản chờ xếp giá. Mở chi tiết và **Xếp giá** để đưa bản về sẵn sàng hoặc dành cho lượt đặt trước.
- Gia hạn do bạn đọc yêu cầu, CBTV kiểm tra và duyệt. Chỉ chưa quá hạn, còn lượt, còn bản sẵn sàng, không có đặt trước; +3ngày từ hạn hiện tại, tối đa2lần theo nhóm/loại.
- Mất/hỏng: ghi sự việc, giữ trách nhiệm khoản mượn cho tới khi CBTV hoàn tất xử lý. Không có phạt tiền tự động. Chỉ chọn đã thu hồi đủ điều kiện xếp giá khi thực tế xác nhận được; bản còn mất/hỏng không tự sẵn sàng.
- Đặt trước theo đầu tài liệu là hàng chờ riêng. Khi có bản phù hợp hệ thống gắn lượt đầu tiên vào bản; chỉ chủ lượt được cho mượn bản đó. Không tự thêm thời hạn hết giữ chỗ. Có thể hủy lượt và phân công lại.
- Lọc quá hạn, phát hành thông báo trênweb; xem BM.01–05 rồi bấmIn. BM.01 cần mã phiếu, BM.05 cần mã thông báo. In qua hộp thoại trình duyệt, có thể lưuPDF. Không tự giả chữ ký/thu phí/email.

## Chính sách

Sinh viên: giáo trình≤10/150ngày, chuyên ngành≤5/90ngày (2×3ngày), thường≤3/15ngày; tổng ngoài giáo trình≤5, tổng mọi loại≤10. Hạn mức cộng tất cả khoản chưa hoàn tất thu hồi, không theo từng phiếu.
Cán bộ/giảng viên: giáo trình10, chuyên ngành5, thường5; thuộc bộ môn đã xác nhận thì hai loại đầu vô hạn, ngoài bộ môn150/90ngày; thường15ngày. Chuyên ngành có hạn và thường được2×3ngày.
Nghiên cứu viên: giáo trình5/150ngày, chuyên ngành10/30ngày (2×3ngày), thường10/15ngày. Khác: tổng3/15ngày không gia hạn. Nhóm không mượn về nhà luôn bị chặn. Chi tiết và nguồn xem docs/BUSINESS_RULES.md.

## Kiểm thử và dữ liệu

```powershell
npx playwright install chromium
npm test
npm run test:api
npm run test:browser
npm run test:layout
npm run test:covers
npm run test:modern
npm audit
```

Test MySQL thật trong database mới `uniborrow_test_*`; cần quyền CREATE/DROP DATABASE cho tài khoản chạy test. Tài khoản và giao dịch giả chỉ tồn tại trong test; kho mẫu được chủ dự án cho phép nhập phát triển không tạo giao dịch hoặc thông tin cá nhân giả. Các script tự dọn đúngDB do chúng tạo. Không dùng database phát triển làm fixture. Chromium thật kiểm tra desktop/375px, form/luồng/nút/in; screenshot tại test-results/ (Git ignore).

Kiểm thử layout bổ sung đủ 7 kích thước màn hình (kể cả 360px) và zoom thật 100/125/150%, 4 trạng thái truy cập; kiểm tra tên dài, modal, bảng báo cáo, phiên/CSRF trên tên miền mới. Ảnh trước giao diện mới ở `test-results/layout-before-modern/`, ảnh sau ở `test-results/modern/` và `test-results/layout-after/`. Extension Chromium tạm chỉ dùng thiết lập zoom cho test, không cài vào trình duyệt cá nhân.

Migration `003_document_covers` thêm bốn cột ảnh vào documents, giữ dữ liệu hiện có. Chạy `npm run backup` và kiểm chứng phục hồi trước khi migrate database đang dùng. Ảnh upload JPEG/PNG/WebP tối đa 5 MB được kiểm tra/nén thành WebP, lưu mặc định ở `.uniborrow-data/covers` (Git ignore); tùy chọn `COVER_STORAGE_DIR` để đặt thư mục riêng. Backup JSON mới bao gồm cả ảnh được tham chiếu. Admin/CBTV thêm ảnh trong form tài liệu hoặc **Chi tiết → Quản lý ảnh bìa**, ghi nguồn/quyền sử dụng; **Xóa ảnh bìa** dùng lại minh họa có nhãn. Bộ seed dùng thông tin sách có thật, không giả bìa chính thức. 62 bìa được liên kết trực tiếp theo ấn bản Open Library; 38 dùng minh họa. Không phân phối lại file bìa bên ngoài trong Git. Khi nguồn không khả dụng, tự dùng minh họa cục bộ. Xem [nguồn và điều kiện sử dụng](docs/DATASET.md).

Chính sách xử lý đồng thời: mọi giao dịch lưu thông khóa checkpoint thư viện và hàng liên quan trong transaction, bao gồm khóa bạn đọc khi kiểm hạn mức; UNIQUE generated column chặn hai khoản đang mở cho một bản. Cách tuần tự hóa này phù hợp quy mô hiện tại, chưa kiểm thử tải lớn. Lỗi hoàn tác toàn bộ giao dịch; DDLmigration cóautocommit và cầnbackup riêng.

## Backup và phục hồi

```powershell
npm run backup
node scripts/restore.js "C:\DuongDanRieng\library-TIMESTAMP.backup.json" uniborrow_restore_kiemtra
```

Backup đủ bảng schema thư viện, bỏ generated column khi chèn phục hồi, đối chiếu SHA256 từng hàng sau restoreDBriêng. Lưu ngoài repo ở `.uniborrow-backups` trong thư mục tài khoảnWindows. Restore chỉ vào database **mới** bắt đầu `uniborrow_restore_`, từ chối ghi đè. Chỉ sử dụng bản backup nội bộ đáng tin cậy vì cóDDL. Không commit SQL/JSONbackup,thôngtinđăngnhập/cookie.

Thiết lập mới dùngschema thư viện trực tiếp. Database bản trước cần quy trình chuyển đổi đã phê duyệt riêng: xem docs/LOAI_BO_THIET_BI.md và scripts/migrate.js. Lệnh migration thông thường từ chối tự xóa bảng cũ nếu không có inventory cụ thể đã được duyệt vàbackup phục hồi kiểm chứng. Không tự áp lệnh chuyển đổi lên database khác.

API: docs/api.md. Trạng thái thực hiện: docs/TIEN_DO.md. Chỉ một agent, không sub-agent; commit/push/merge chỉ khi chủ dự án yêu cầu. Cập nhật GitHub không đồng nghĩa triển khai Internet.

Bản đã xử lý mất/hỏng nhưng sau đó tìm lại/sửa chữa: trong Chi tiết, chọn Xác nhận phục hồi bản, nhập căn cứ và xác nhận đã kiểm tra thực tế. Chỉ bản không còn khoản mượn mở mới được chuyển chờ xếp giá; vẫn cần xác nhận Xếp giá riêng để sẵn sàng.

## Sinh viên và quyền Admin

Migration004 bổ sung students/student_accounts, tổng18 bảng. Sinh viên dùng users.role=reader và reader_profiles.reader_type=student; mật khẩu scrypt chỉ ở users. Mỗi sinh viên/tài khoản liên kết UNIQUE hai phía, MSSV9 chữ số. Đăng nhập và mỗi API yêu cầu liên kết/trạng thái còn hoạt động; transaction tạo phiếu kiểm lại dưới khóa. Không đăng ký công khai: POST /api/auth/register trả404.

Admin mở **Quản lý sinh viên** tại /admin để tìm tên/MSSV/email, lọc trạng thái, phân trang20 hàng và xác nhận khóa/mở. Chỉ Admin được gọi API này, thao tác thu hồi phiên và ghi nhật ký; không đổi mật khẩu/thẻ/nhóm/liên kết. CBTV và các nhóm bạn đọc khác giữ chính sách hiện có. Xem [quản lý sinh viên](docs/STUDENT_ADMIN.md).

Có bộ100 sinh viên mô phỏng: tên tổ hợp tiếng Việt, MSSV2026+5 chữ số ngẫu nhiên; email theo tên/viết tắt+7 số cuối MSSV và đúng @phenika.edu.vn. Không tạo hộp thư thật hoặc gửi email. Seed mặc định chỉ cho database test/demo; nhập chính cần chỉ định riêng và backup/restore kiểm chứng, không tự seed khi start. Xem [hướng dẫn seed và công cụ dữ liệu](docs/STUDENT_DEMO.md).

Mã nguồn không kèm tài khoản, mật khẩu, database, danh sách sinh viên hay file Excel/TXT bàn giao. Clone mới cần cấu hình .env riêng, migrate và tạo Admin qua CLI; push GitHub không đồng bộ dữ liệu MySQL. Hướng dẫn [tài khoản Admin và bảo toàn dữ liệu](docs/ADMIN_ACCOUNTS.md).

“Dữ liệu mô phỏng phục vụ đồ án, không phải danh sách sinh viên hoặc tài khoản email chính thức của trường.”
