# Tên miền nội bộ và sửa giao diện — 13/12/2026

Nhánh triển khai `codex/phenikaa-library`; làm trực tiếp trong UniBorrow hiện có, một agent. Đây là bản ghi đợt sửa tên miền/giao diện trước phát hành; mã nguồn được chuẩn bị phát hành lên nhánh main theo yêu cầu riêng của chủ dự án. Nội dung dưới đây không thay thế nghiệp vụ đã xác nhận.

## Địa chỉ và môi trường

- Trước: `http://localhost:3000`, Express chạy cục bộ; không tìm thấy cấu hình hosting/reverse proxy/HTTPS trong dự án.
- Cấu hình máy hiện tại: `http://uniborrow.com`, Node lắng nghe `127.0.0.1:80`. Địa chỉ dự phòng: `http://localhost` hoặc `http://127.0.0.1` (không thêm `:3000`).
- `.env` được sao lưu riêng trước khi sửa; chỉ cập nhật PORT/HOST/APP_ORIGIN/APP_ORIGIN_ALIASES/NODE_ENV/TRUST_PROXY. Giữ nguyên toàn bộ cấu hình MySQL. Không thay đổi schema hoặc dữ liệu thư viện.
- **Còn bước hệ điều hành:** phiên Codex không có quyền ghi file hosts (EPERM). Chạy PowerShell **Run as administrator** rồi chạy:

```powershell
powershell -ExecutionPolicy Bypass -File "F:\Uniborrow\scripts\configure-local-domain.ps1"
```

Script sao lưu hosts bên ngoài repository trong `%USERPROFILE%\.uniborrow-local\hosts-backups`, thêm `127.0.0.1 uniborrow.com`, xóa DNS cache; chạy lại không thêm trùng, từ chối nếu tên miền có ánh xạ khác. Kiểm tra cú pháp script đã đạt; chưa thực thi ghi hosts vì thiếu quyền Administrator. Không đổi ACL hoặc bỏ qua UAC.

Sau đó mở `http://uniborrow.com`, trang cán bộ là `/admin`. Nếu chưa chạy script, sử dụng `http://localhost`. Có thể cần Ctrl+F5 sau cập nhật giao diện. Tên miền nội bộ chỉ ghi đè phân giải tên trên máy, không chứng minh quyền sở hữu tên miền công khai và không đăng ký DNS Internet.

## Cài từ đầu hoặc đổi cổng

`.env.example` giữ mặc định dễ chạy `localhost:3000`. Để dùng tên miền mới trên máy cài lại, giữ nguyên các biến DB và đặt:

```dotenv
HOST=127.0.0.1
PORT=80
APP_ORIGIN=http://uniborrow.com
APP_ORIGIN_ALIASES=http://localhost,http://127.0.0.1
NODE_ENV=development
TRUST_PROXY=false
```

Chạy script hosts bằng quyền Administrator, sau đó `npm start`. Nếu cổng 80 bị chiếm, chọn cổng trống, ví dụ PORT=3000, APP_ORIGIN=http://uniborrow.com:3000 và các alias cùng cổng; truy cập phải kèm cổng. Không tự dừng dịch vụ đang chiếm cổng. Để quay về localhost:3000, đặt lại PORT=3000, APP_ORIGIN=http://localhost:3000, APP_ORIGIN_ALIASES= rồi khởi động lại; có thể bỏ riêng dòng UniBorrow đã thêm trong hosts khi không cần.

## Phiên đăng nhập và tài nguyên

Frontend giữ URL tương đối `/api/...`, `/css/...`, `/js/...`, `/admin`, `/`; chuyển hướng đăng nhập/đăng xuất giữ cùng origin. Không có API URL trỏ cứng sang localhost hay tên miền cũ. Không cần mở CORS cho ứng dụng cùng origin.

Cookie vẫn host-only, HttpOnly, SameSite=Lax, không lưu token trong localStorage, không thêm Domain=.uniborrow.com. CSRF yêu cầu Origin khớp chính origin nhận request và thuộc danh sách cấu hình tường minh; alias không cho phép gửi chéo origin. Mỗi tên truy cập có cookie riêng, nên đăng nhập lại khi đổi từ localhost sang tên miền mới. Cookie Secure bật trong production; cấu hình production bị từ chối nếu APP_ORIGIN chưa là HTTPS.

## Truy cập từ máy khác

Hiện chỉ mở trên máy này. Nếu cần dùng trong LAN: trên máy chủ đặt HOST=0.0.0.0, giữ APP_ORIGIN=http://uniborrow.com, khởi động lại; quản trị Windows chỉ mở cổng 80 cho mạng Private đáng tin cậy. Trên máy khách thêm **IP LAN thật của máy chủ** cùng `uniborrow.com` vào hosts bằng quyền Administrator. Không dùng script ánh xạ 127.0.0.1 trên máy khách nếu ứng dụng chạy ở máy chủ khác. Không cần công khai MySQL ra LAN. Đợt này chưa mở firewall và chưa kiểm thử từ máy thứ hai.

Triển khai Internet cần quyền quản lý tên miền, DNS trỏ tới máy chủ, hosting/reverse proxy và chứng chỉ HTTPS hợp lệ. Khi có hạ tầng đó mới đặt APP_ORIGIN=https://uniborrow.com, NODE_ENV=production, TRUST_PROXY=true nếu đúng một reverse proxy tin cậy, đồng thời chặn truy cập thẳng tới Node. Đợt này không mua tên miền, không sửa DNS bên ngoài và không triển khai công khai.

## Nguyên nhân và phần đã sửa

- Nội dung nguồn thiếu khoảng trắng: giờ phục vụ, nhà A4, số lượng/thời hạn trong nội quy, “được CBTV”, “chậm nhất 03 ngày”. Sửa nguyên văn ở HTML và chuỗi render, giữ nguyên giá trị chính sách.
- Tiêu đề h1 dùng letter-spacing âm; đã trả về normal và tăng line-height hợp lý, vẫn Arial hỗ trợ tiếng Việt.
- Nút trực tiếp trong card không có nhóm bố cục; card Flex xếp nút sát nhau. Chuẩn hóa tại UI.groupActions dùng `.actions` flex-wrap/gap, áp dụng toàn bộ danh sách và chi tiết bản; bỏ margin nút bù riêng lẻ.
- Cho phép tiêu đề/nhãn/nút/trạng thái xuống dòng và ngắt chuỗi dài; giới hạn nút theo container, thêm khoảng cách icon/chữ. Không dùng overflow:hidden để che nội dung.
- Ô chọn có tên dài hiển thị thêm toàn bộ lựa chọn khi nội dung không vừa; cập nhật khi đổi lựa chọn hoặc thay đổi kích thước.
- Bảng nhiều cột giữ đầy đủ dữ liệu bằng cuộn ngang riêng trong khu vực báo cáo, có chỉ dẫn và hỗ trợ focus bàn phím. Không ép cột biến mất trên điện thoại; chỉ dẫn không in lên biểu mẫu.
- Thêm favicon UniBorrow để loại bỏ request favicon 404 trong console.

## Kiểm thử và ảnh

`npm test`: 21/21 đạt với MySQL thật ở database mới `uniborrow_test_*`; kiểm tra lại toàn bộ mượn/duyệt/giao/thu hồi/xếp giá, gia hạn, đặt trước, quota/transaction, ownership/401/403 và backup/restore. `npm audit`: 0 vulnerabilities.

Đối chiếu trước/sau bằng hash toàn bộ hàng và DDL: cả 15 bảng ngoài sessions không thay đổi, giữ nguyên 4 tài khoản. Sessions chỉ được xử lý theo đăng nhập/logout/hết hạn bình thường. File kiểm chứng và bản sao `.env` nằm riêng tại `%USERPROFILE%\.uniborrow-local\domain-update-TIMESTAMP`, không vào Git. Đợt này không chạy migration trên database vận hành.

`npm run test:layout`: Chromium thật, 72 tổ hợp gồm khách chưa đăng nhập/bạn đọc/CBTV/Admin × 1920×1080, 1536×864, 1366×768, 1280×720, 768×1024, 390×844 × zoom 100%, 125%, 150%. Zoom bằng chrome.tabs.setZoom trong extension tạm chỉ phục vụ test, xác minh devicePixelRatio thật; không dùng CSS zoom hoặc giả API. Fixture dài có dấu, chuỗi không khoảng trắng, phiếu, khoản mượn/quá hạn/gia hạn/đặt trước/thông báo/sự việc/nhật ký. Có kiểm tra modal chi tiết, biên mục, xác nhận, ghi tại quầy, tìm bản và hồ sơ thẻ; bảng báo cáo, đăng nhập/logout trên tên miền mới và localhost alias. Không phát hiện lỗi console/network hoặc các lỗi layout được kiểm tra sau sửa. Bảng rộng có cuộn ngang chủ động, không tính là tràn toàn trang.

Trình duyệt kiểm thử ánh xạ `uniborrow.com` về 127.0.0.1 bằng resolver riêng để không phụ thuộc quyền ghi hosts. Đây không phải bằng chứng Windows đã ánh xạ tên miền. Máy chủ thật cổng 80 đã kiểm tra trang chủ, Admin cũ đăng nhập, /admin và stats200, logout vô hiệu phiên401; không đưa thông tin tài khoản vào ảnh/báo cáo.

Ảnh dữ liệu giả được lưu tại `test-results/layout-before/` và `test-results/layout-after/` (Git ignore), ví dụ `admin-390x844-1.png`, `reader-1366x768-1.png`. Ảnh sau sửa bổ sung `admin-counter-150.png`, `admin-report-150.png`; results.json lưu kết quả ma trận. Chụp qua CDP browser surface để tọa độ clip không sai khi browser zoom khác 100%.

Không tuyên bố đã kiểm thử DNS Internet/HTTPS thật, LAN máy thứ hai, hoặc mọi tổ hợp dữ liệu ngoài ma trận nêu trên. Windows hosts vẫn cần người dùng chạy lệnh Administrator.

## File của đợt sửa

Sửa: app.js, .env.example, .env (riêng, Git ignore), package.json, views/index.html/admin.html, public/css/style.css, public/js/library-ui.js/reports.js, README.md, HUONG_DAN_CHUYEN_MAY.md, AGENTS.md, docs/TIEN_DO.md, docs/verification.md, docs/api.md.

Thêm: lib/runtime-config.js, scripts/configure-local-domain.ps1, public/favicon.svg, test/layout.test.js, test/runtime-config.test.js và tài liệu này. Những thay đổi thư viện chưa commit đã có trước đợt này được giữ nguyên; output/ và report-work/ không bị đụng tới.
