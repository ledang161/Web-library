# Nhật ký triển khai — 12/12/2026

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
