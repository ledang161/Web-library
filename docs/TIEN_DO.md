# Nhật ký triển khai — 12/12/2026

## Kho khởi tạo và phát hành GitHub — cập nhật mới nhất

Theo yêu cầu mới của chủ dự án, được phép nhập kho mẫu, commit/push và hợp nhất nhánh mặc định nếu kiểm thử/bảo mật đạt. Đã thêm 100 đầu thư mục có nguồn Open Library và 442 bản/vị trí mô phỏng; 34 tiếng Việt/66 tiếng Anh, 62 bìa liên kết theo ấn bản/38 minh họa. Không tạo giao dịch hoặc tài khoản giả. Database vẫn 16 bảng/4 tài khoản; 0 khoản mượn/phiếu, dữ liệu gốc đối chiếu giữ nguyên. Seed lặp thêm 0/bỏ qua 100.

Bộ npm test mới đạt 24/24, ma trận 84 trường hợp đạt; npm audit 0 lỗ hổng. Có test MySQL seed mới/đồng thời/rollback/chỉnh tay, tìm không dấu và UI 100 đầu. README và DATASET.md hướng dẫn clone/migrate/seed, nguồn từng ấn bản và giới hạn ảnh. Các dòng danh mục trống hoặc chưa được phép push bên dưới là lịch sử trước yêu cầu này. Kết quả phát hành phải đối chiếu Git remote, không suy ra từ tài liệu.

Preview mã mới tại http://localhost:3001 vì công cụ từ chối dừng tiến trình cổng 80. .env, hosts và tên miền không đổi; localhost cổng 80 vẫn là tiến trình cũ. Không coi cập nhật GitHub là deploy Internet.


## Bản giao diện Modern University Library — trạng thái mới nhất

Nhánh `codex/modern-library-ui`, nền `ed26c86`. Một agent chính thực hiện tuần tự. Đã nâng cấp trang chủ, đăng nhập, tra cứu grid/list, chi tiết, tài liệu cá nhân và không gian Admin/CBTV bằng CSS tokens, Be Vietnam Pro và Lucide cục bộ. Có quản lý bìa upload/xem trước/thay/xóa, fallback minh họa, dashboard từ dữ liệu thật và responsive. Không đổi chính sách lưu thông hoặc tên miền, không khôi phục nghiệp vụ thiết bị.

Migration `003_document_covers` chỉ bổ sung bốn cột ảnh vào documents, đã thử lặp trên database phục hồi riêng rồi mới áp dụng. Đã sao lưu/phục hồi kiểm chứng trước và sau thay đổi; dữ liệu gốc giữ nguyên. Database vận hành vẫn có 16 bảng, 4 tài khoản và 0 tài liệu; không thêm sách giả và không tuyên bố đã tìm bìa cho danh mục trống.

Kiểm thử cuối: `npm test` **23/23 đạt**, không bỏ qua; MySQL thật, Chromium, 84 trường hợp layout ở 7 kích thước × 3 zoom thật × 4 trạng thái truy cập. `npm audit`: 0 vulnerabilities. Admin hiện có đăng nhập/mở form/đăng xuất thành công, không lưu dữ liệu thử vào vận hành. Xem [GIAO_DIEN_HIEN_DAI.md](GIAO_DIEN_HIEN_DAI.md) và [verification.md](verification.md).

Bản xem trước chạy tại **http://localhost** (127.0.0.1:80). Tên miền uniborrow.com vẫn cần thiết lập Windows hosts bằng Administrator; chưa triển khai Internet. Chưa commit/push bản giao diện mới, chờ chủ dự án xem xét. Các mục bên dưới là nhật ký các đợt trước, không thay thế trạng thái này.

## Chuẩn bị phát hành GitHub ngày 13/12/2026

Chủ dự án đã yêu cầu commit và cập nhật repository GitHub hiện tại lên nhánh chính main. Nhánh triển khai là codex/phenikaa-library, baseline bf75677; tích hợp lịch sử mới của origin/main bằng merge thông thường, không force push hoặc reset lịch sử. Các câu “chưa commit/push” trong phần nhật ký bên dưới mô tả thời điểm kiểm chứng trước khi phát hành, không phải lệnh cấm cập nhật theo yêu cầu này. Kết quả push phải được xác minh riêng bằng mã commit trên remote.

Đã chạy lại npm test đạt 21/21, npm audit không phát hiện lỗ hổng; rà soát cả file tracked và file mới. Chỉ phát hành mã nguồn, schema/migration và tài liệu đã làm sạch; không đưa .env, backup/inventory thực tế, báo cáo cá nhân, output/, report-work/, node_modules hoặc kết quả test vào Git. Không thay đổi database vận hành trong đợt phát hành. Hướng dẫn clone/cài từ đầu và chuyển máy đã được cập nhật.

**Cập nhật 13/12/2026:** đã sửa khoảng trắng nội dung, typography và nhóm nút dùng chung, hỗ trợ tên dài/bảng trên điện thoại. Cấu hình riêng đổi từ localhost:3000 sang uniborrow.com tại 127.0.0.1:80; alias http://localhost hoạt động. Tên miền trong Windows còn chờ chạy script hosts bằng Administrator do EPERM. Kiểm thử toàn bộ 21/21 đạt, ma trận layout 72 trường hợp với zoom thật. Không thay schema/dữ liệu thư viện, không commit/push. Xem TEN_MIEN_VA_GIAO_DIEN.md cho địa chỉ hiện tại; các địa chỉ localhost:3000 dưới đây là ghi nhận lịch sử của ngày 12/12.

Đã triển khai trên nhánh `codex/phenikaa-library`, từ baseline `bf75677`. Một agent chính tự thực hiện tuần tự; không sub-agent. Chưa commit, push hoặc merge.

## Dữ liệu và chuyển đổi

Người dùng đã xác nhận riêng danh sách xóa. Trước khi chuyển, dữ liệu được đối chiếu với bản đã duyệt, sao lưu mới và phục hồi thử; đã thử migration trên bản phục hồi riêng trước khi áp dụng thật.

- Đã xóa đúng3 bảng và35 hàng trong biên bản LOAI_BO_THIET_BI.md.
- Giữ4 tài khoản, nguyên ID/tên/email/mật khẩu; đổi vai trò student thành reader. Phiên được giữ nguyên tại thời điểm migration, sau đó vẫn hết hạn/đăng xuất theo cơ chế bình thường.
- Schema thư viện hiện có16 bảng. Danh mục, bản tài liệu và khoản mượn thực tế đang trống; cần nhập dữ liệu thật và xác minh thẻ, không dùng seed giả.
- Backup: `%USERPROFILE%\.uniborrow-backups\approved-library-switch-1797074156900\before-switch-full.sql`. Cùng thư mục có result.json và inventory được phép xóa. Không đưa các file này lên Git.

## Chức năng

Đã đồng bộ schema, backend, frontend và tài liệu theo8 bước. Có thẻ/nhóm bạn đọc; biên mục/bản vật lý; phiếu nhiều tài liệu và ghi tại quầy; tìm/xác nhận bản; giao theo quota; trả/thu hồi từng bản; gia hạn; đặt trước; mất/hỏng; xếp giá; quá hạn/thông báo web; lịch sử và biểu mẫuBM.01–05 có xem trước/in.

Giữ auth/session/CSRF/scrypt, quyền Admin/CBTV/bạn đọc và ownership. Endpoint cũ trả404; không còn bảng/chức năng vận hành thiết bị. Các tên cũ chỉ còn ở migration, kiểm thử chuyển đổi/kiểm thử âm và biên bản thay đổi, không phải tính năng lịch sử.

Mọi giao dịch lưu thông được tuần tự hóa bằng khóa checkpoint thư viện và khóa hàng liên quan. Quota được kiểm lại khi giao, tính mọi khoản chưa đóng. UNIQUE bản đang mở bảo vệ một bản không thể cho hai người cùng mượn.

## Kiểm chứng và sử dụng

Xem verification.md để biết kết quả lần chạy cuối. Đã kiểm tra Admin cũ đăng nhập thật thành công, trangAdmin/APIstats/readers200; API danh mục200 và danh mục trống; API cũ404; người chưa đăng nhập vàoAdmin nhận401. Phiên kiểm chứng đã đăng xuất.

Server chạy http://localhost:3000. Bước dùng tiếp: đăng nhập Admin cũ → Cán bộ thư viện → Xác minh bạn đọc/cấp thẻ → Thêm tài liệu → Chi tiết/Thêm bản. Có thể cấp quyền CBTV cho tài khoản khác. Không chạy SQL backup cũ đè lên schema đã chuyển.

## Giới hạn

- Chưa triển khai public, chưa kiểm thử tải lớn hoặc HTTPS production. Khóa tuần tự phù hợp quy mô hiện tại.
- Biểu mẫu in qua trình duyệt, không ký số; trường không áp dụng để trống hoặc ghi không áp dụng.
- Không email tự động, tài liệu số, mức phạt/thu phí, liên thư viện, sách tặng hoặc Koha.
- Không tự đặt thời gian hết giữ chỗ; bạn đọc/CBTV có thể hủy lượt còn hoạt động.
- Chỉ tự review do yêu cầu một agent. Không coi test đạt là chứng minh mọi trường hợp ngoài phạm vi.

Kiểm live sau rà soát trực quan: 62 bìa/38 minh họa, 100 ảnh hiển thị, không lỗi JS/CSP/request. Loại 4 ảnh ứng viên sai/chưa đủ căn cứ; không thay sách hoặc số bản.

Kiểm tra phát hành: clone mới từ GitHub mã nguồn 1785b11, npm ci/migrate/seed/seed lặp/Express smoke đạt; npm test ở clone đạt 24/24, gồm 84 layout case. Mã nguồn và UI trong working tree sạch trước khi ghi kết quả tài liệu. Phát hành nhánh mặc định dùng fast-forward, không force/reset/xóa lịch sử hoặc nhánh tính năng; xác nhận kết quả bằng git ls-remote.
