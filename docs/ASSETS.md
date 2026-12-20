# Nguồn và quyền sử dụng tài nguyên giao diện

## Ảnh không gian

File public/assets/images/library-helsinki.webp, ảnh của **Jessie Hsu**, mô tả nguồn “University library in Helsinki”. Nguồn: https://unsplash.com/photos/a-long-row-of-bookshelves-in-a-library-up3eJRBrEvk. Ảnh CDN gốc: https://images.unsplash.com/photo-1634219848983-61999db64b89.

Giấy phép đã đối chiếu: https://unsplash.com/license. Trang ảnh ghi Free to use under the Unsplash License, cho phép tải/lưu và sử dụng trong website; dự án không bán lại ảnh nguyên trạng hoặc xây dựng kho ảnh cạnh tranh. Bản WebP được lấy từ nguồn ảnh này qua tham số xử lý của CDN, lưu cục bộ khoảng 298 KB, dùng minh họa hero/login. Giao diện ghi tên tác giả/nguồn và nêu rõ **không phải ảnh Thư viện Phenikaa**. Không nhận địa điểm minh họa thành cơ sở đang vận hành UniBorrow.

Có thêm bản WebP 640px và 960px được thu nhỏ từ file cục bộ để trình duyệt chọn qua srcset, tránh tải ảnh lớn không cần thiết trên điện thoại. Ba file kích thước cùng một ảnh, không phải ba ảnh thư viện khác nhau.

## Font

Be Vietnam Pro, lấy từ @fontsource/be-vietnam-pro; SIL Open Font License. Bản giấy phép nguyên văn được giữ ở public/assets/fonts/LICENSE.txt. WOFF2 tiếng Việt/Latin/Latin Extended, weight 400/500/600/700 được phục vụ cục bộ qua public/css/fonts.css, font-display:swap. Không phụ thuộc Google Fonts khi mở website.

## Icon

SVG Lucide từ lucide-static, ISC License. Giữ thông báo bản quyền và giấy phép nguyên văn tại public/assets/icons/LICENSE.txt. Chỉ đóng gói những icon dùng trong giao diện vào sprite.svg. Không dùng emoji thay cho icon.

## Minh họa danh mục

cover-textbook.svg, cover-specialist.svg, cover-general.svg, cover-reference_only.svg là SVG minh họa generic do dự án định nghĩa. Chỉ mô tả loại tài liệu, không giả bìa/nhan đề/tác giả hoặc phiên bản của sách có thật. Trên ảnh và component đều ghi đây là minh họa. Đây là phương án fallback, không tính là ảnh bìa chính thức đã tìm được.

## Ảnh do cán bộ tải lên

Người tải phải kiểm tra quyền sử dụng và tính khớp với tài liệu/phiên bản; ghi nguồn và phân loại ảnh trước khi lưu. Không tự tải/cache ảnh từ Open Library, Google Books hoặc nhà xuất bản khi chưa xác minh quyền và phiên bản. Danh mục vận hành đang trống nên đợt này không phát sinh tra cứu bìa ISBN hoặc tải bìa của sách có thật.

Ảnh upload nằm ngoài mã nguồn theo COVER_STORAGE_DIR; backup/restore thư viện kèm ảnh được tham chiếu. Không commit ảnh upload thực tế hoặc backup vào Git. Các file ảnh tổng hợp trong test chỉ phục vụ kiểm thử ở database/thư mục tạm riêng.

## Tái tạo asset đóng gói

Sau npm ci, chạy npm run assets:prepare để tái tạo font/icon nếu cần. Ảnh không gian và SVG minh họa đã nằm trong public/assets/images; không tải lại ảnh ngoài khi người dùng truy cập. Asset đã đóng gói trong repository nên npm start không yêu cầu chạy bước tạo asset hay build.

## Bìa bộ dữ liệu khởi tạo

Đợt tiếp theo được chủ dự án cho phép: 100 đầu tài liệu/442 bản mô phỏng. 62 URL bìa trực tiếp theo cover ID của chính ấn bản Open Library, 38 dùng minh họa. [Hướng dẫn Covers API](https://openlibrary.org/dev/docs/api/covers) yêu cầu img src trỏ covers.openlibrary.org; không crawl/tải hàng loạt hoặc phân phối file bìa qua Git. Metadata nguồn và danh sách chưa có bìa thật xem [DATASET.md](DATASET.md). Giấy phép mở metadata không tự cấp quyền tái phân phối bìa. Đoạn ghi danh mục trống ở trên là thời điểm trước đợt này.
