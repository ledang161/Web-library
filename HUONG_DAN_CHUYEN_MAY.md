# Chuyển UniBorrow sang máy khác

Phiên bản thư viện được phát hành trên nhánh main của repository hiện tại. Nhánh nâng cấp giao diện/kho: codex/modern-library-ui; lịch sử chuyển nghiệp vụ gốc trên codex/phenikaa-library. Không dùng SQL cũ để ghi đè database thư viện đang vận hành.

## Lấy mã nguồn

Máy chưa có repository:

```powershell
git clone --branch main https://github.com/ledang161/Web-library.git
cd Web-library
npm ci
npx playwright install chromium
```

Máy đã có repository: kiểm tra git status, giữ hoặc commit riêng các thay đổi của bạn trước khi chuyển main; chạy git fetch origin rồi git switch main và git pull --ff-only origin main. Nếu Git báo phân nhánh hoặc xung đột, không reset --hard và không ghi đè.

## Cấu hình và dữ liệu

1. Cài Node.js 24 (đã kiểm chứng 24.21.0), npm 11.19.0, MySQL 8.0.46; Workbench tùy nhu cầu. MySQL cần đang chạy.
2. Chuyển .env và bản backup thư viện qua kênh riêng, không đưa lên GitHub và không copy node_modules. Giữ nguyên mật khẩu ứng dụng trong backup; tài khoản/mật khẩu MySQL trên laptop được cấu hình riêng.
3. Nếu giữ dữ liệu cũ: chạy node scripts/restore.js "DUONG_DAN.backup.json" uniborrow_restore_laptop. Công cụ chỉ phục hồi vào database mới, từ chối ghi đè. Đổi DB_NAME trong .env về database mới, sửa DB_HOST/DB_PORT/DB_USER/DB_PASSWORD theo laptop. Không chạy lại thao tác xóa dữ liệu cũ đã hoàn tất trên máy bàn.
4. Nếu cài mới không mang dữ liệu: tạo database utf8mb4 theo README, sao chép .env.example thành .env và cấu hình MySQL. Không ghi đè .env đã có. GitHub chứa schema/migration và bộ thư mục công khai/442 bản mô phỏng, không có tài khoản hoặc bản xuất dữ liệu vận hành.
5. Chạy npm run migrate. Trên schema thư viện lệnh có thể chạy lặp; không tự thêm seed. Muốn kho khởi tạo 100 đầu/442 bản, chạy npm run seed:library; chạy lại không sửa tài liệu/bản đã tồn tại. Chỉ chạy npm run create-admin nếu cài mới cần tài khoản quản trị, không tạo lại Admin đã được phục hồi.
6. Chọn PORT=3000, HOST=127.0.0.1, APP_ORIGIN=http://localhost:3000, APP_ORIGIN_ALIASES=, NODE_ENV=development để chạy đơn giản. Chạy npm start rồi mở http://localhost:3000.

## Tên miền nội bộ

Muốn dùng http://uniborrow.com: đặt PORT=80, HOST=127.0.0.1, APP_ORIGIN=http://uniborrow.com, APP_ORIGIN_ALIASES=http://localhost,http://127.0.0.1, NODE_ENV=development, TRUST_PROXY=false.

Mở PowerShell Administrator tại thư mục repository và chạy:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\configure-local-domain.ps1
```

Sau đó npm start và truy cập http://uniborrow.com. Nếu chưa cấu hình hosts, có thể dùng http://localhost trên cổng 80. Không mang nguyên hosts máy bàn ghi đè hosts laptop. Tên miền nội bộ không phải triển khai Internet; xem docs/TEN_MIEN_VA_GIAO_DIEN.md cho truy cập LAN và giới hạn HTTPS.

## Kiểm thử và công việc tiếp theo

Chạy npm test; dữ liệu giả chỉ vào database mới uniborrow_test_*, cần tài khoản kiểm thử có quyền tạo/xóa database riêng. npm run test:layout kiểm tra thêm 7 kích thước và zoom thật. Không dùng database vận hành làm fixture.

Sau khi khởi động: đăng nhập Admin → xác minh hồ sơ/thẻ thật → nhập biên mục → thêm từng bản tài liệu → kiểm tra quy trình mượn, thu hồi và xếp giá. Có thể khởi tạo 100 đầu/442 bản mô phỏng bằng seed; nguồn, số liệu và hướng dẫn bìa trong docs/DATASET.md. Giữ tài khoản và lịch sử thật bằng backup riêng.

Chính sách cố định ở docs/BUSINESS_RULES.md; tiến độ ở docs/TIEN_DO.md; kết quả kiểm chứng ở docs/verification.md; API ở docs/api.md. Chỉ một agent, không tự push/merge/deploy khi chưa được chủ dự án yêu cầu. Không khôi phục nghiệp vụ thiết bị.
