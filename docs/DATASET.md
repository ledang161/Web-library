# Bộ dữ liệu khởi tạo UniBorrow

Được chủ dự án cho phép nhập vào database phát triển. Đây **không phải danh mục hoặc tồn kho thực tế của Thư viện Phenikaa**. Thư mục dựa trên ấn bản có thật; mã tài liệu, mã bản, số bản và vị trí là mô phỏng đồ án. Không tạo tài khoản, thẻ hoặc giao dịch mượn trả giả.

## Quy mô

- 100 đầu tài liệu, 442 bản; 34 tiếng Việt, 66 tiếng Anh.
- 62 bìa liên kết theo ấn bản Open Library, 38 minh họa fallback. Tỷ lệ bìa nguồn: 62%; chưa đạt mục tiêu 90%, không thay bằng bìa sai sách.
- 63 ISBN-13 có checksum hợp lệ; trường trống khi chưa có căn cứ. ISBN-10 hợp lệ được chuyển sang ISBN-13 theo chuẩn, giữ giá trị nguồn ở source_isbn_10.

| Chuyên ngành | Đầu tài liệu | Bản mô phỏng |
|---|---:|---:|
| Công nghệ thông tin | 15 | 67 |
| Trí tuệ nhân tạo và khoa học dữ liệu | 10 | 40 |
| Điện – Điện tử | 10 | 50 |
| Cơ khí và Cơ điện tử | 10 | 50 |
| Toán học và Vật lý | 10 | 50 |
| Kinh tế và Quản trị kinh doanh | 10 | 41 |
| Y học và Dược học | 10 | 50 |
| Ngoại ngữ | 10 | 50 |
| Kỹ năng mềm | 5 | 15 |
| Văn học và Kiến thức phổ thông | 10 | 29 |

Tỷ lệ ngôn ngữ lệch đề xuất 60/40 để ưu tiên ấn bản có tên, tác giả và thông tin xuất bản đối chiếu được. Có cả các ấn bản cũ, không giới thiệu đây là danh mục sách mới nhất hoặc giáo trình chính thức của trường. Cán bộ có thể biên mục lại theo bản sách thật.

## Nguồn và giới hạn xác minh

Metadata: [Open Library](https://openlibrary.org), [CC0 cho dữ liệu đóng góp](https://openlibrary.org/help/faq/using), [lưu ý giấy phép](https://openlibrary.org/developers/licensing). Mỗi bản ghi có source_url, source_edition, source_work, ngày lấy và ghi trách nhiệm nguồn; bảng cuối tài liệu dẫn đến từng ấn bản. Ưu tiên ghi trách nhiệm của ấn bản khi khác tác giả cấp tác phẩm (Guyton–Hall, Nelson–Cox); tác giả khác có thể chỉ đầy đủ theo bản ghi công khai, không tự thêm người. Không suy diễn năm từ năm xuất bản đầu tiên của tác phẩm. Một số ấn bản/tập hoặc bản dịch khác nhau được giữ riêng với năm/ISBN/nguồn tương ứng.

Open Library là dữ liệu cộng đồng, không thay cho kiểm kê và đối chiếu sách vật lý; không cam kết metadata nguồn không bao giờ có lỗi. Mô tả tiếng Việt được viết ngắn từ chủ đề nhan đề, ghi rõ không phải trích đoạn/tóm tắt đã đọc toàn bộ sách. Không sao chép mô tả dài có bản quyền.

## Ảnh và giấy phép

[Covers API yêu cầu dùng img src trực tiếp](https://openlibrary.org/dev/docs/api/covers). Bộ seed dùng cover ID gắn trong chính ấn bản, không lấy cover bất kỳ từ một tác phẩm có nhiều phiên bản. Không tải hàng loạt/cache/phân phối ảnh Open Library trong Git. Chỉ cho phép URL HTTPS cố định covers.openlibrary.org/b/id/ID-L.jpg?default=false; CSP chỉ mở thêm host ảnh này và archive.org/*.archive.org dùng cho các chuyển hướng lưu trữ của Covers API, không mở CORS hoặc server fetch URL tùy ý. Có referrer-policy no-referrer, lazy loading, tỷ lệ 2:3/contain; mất mạng hoặc 404 đưa về minh họa cục bộ có nhãn. Không tìm ảnh bằng API thư mục mỗi lần mở trang; chỉ tải ảnh qua trình duyệt theo hướng dẫn nguồn.

62 liên kết bìa không đồng nghĩa đã có quyền sao chép/phân phối lại 62 file ảnh hoặc mọi bản ghi cộng đồng đều đã được chuyên gia duyệt bằng mắt. Giao diện dự phòng không phụ thuộc vào nguồn bên ngoài để đọc thư mục/mượn trả. Ảnh tự tải lên vẫn được kiểm file/chuyển WebP và lưu ngoài Git như trước. Nguồn/giấy phép font, icon, hero và SVG xem [ASSETS.md](ASSETS.md).

## Khởi tạo và chạy lại

```powershell
npm ci
# Cấu hình .env và database mới theo README
npm run migrate
npm run seed:library -- --check
npm run seed:library
npm run create-admin
npm start
```

Không cần kết nối API thư mục để seed; JSON đã đóng gói. Không tự chạy seed lúc start, không có mật khẩu/tài khoản mẫu. Với database đang dùng, chạy npm run backup trước; công cụ tự phục hồi vào database mới và kiểm đối chiếu.

Seed chỉ INSERT trong một transaction, khóa checkpoint dùng chung lưu thông. Bỏ qua đầu đã tồn tại theo mã/ISBN hoặc tên+tác giả+nhà xuất bản+năm. Không UPDATE/DELETE/TRUNCATE/DROP dữ liệu, không sửa bản đã bị cán bộ đổi trạng thái, không tạo lại các bản đã xóa của đầu đã tồn tại. Lỗi một bản thì rollback toàn bộ lần nhập. Nhập đồng thời dùng cùng khóa nên không nhân đôi; thao tác bên ngoài không dùng khóa vẫn bị UNIQUE phát hiện và rollback. Không ghi đè metadata hoặc ảnh cán bộ đã chỉnh.

seeds/document-copies.json tách riêng các bản, có khu/giá/ngăn/mã vị trí; location lưu mô tả tổng hợp phù hợp schema hiện tại. Các trường source/edition phục vụ xuất xứ nằm trong JSON và description, không thêm cột hoặc bảng DB. Phân nhóm chính sách là lựa chọn biên mục của bộ đồ án, không tuyên bố trường đã chỉ định sách đó làm giáo trình.

Tùy chọn scripts/collect-library-metadata.js lấy dữ liệu với cache riêng và nhịp giới hạn; kết quả sau này chỉ nằm .uniborrow-data/source-cache/collected-documents.json, **không ghi đè bộ seed đã rà soát**. Không chạy công cụ này lúc cài đặt hoặc khởi động.

## Kiểm thử

npm run test:dataset dùng MySQL riêng: seed sạch, chạy lặp/giữ chỉnh tay, đồng thời, rollback khi mã bản trùng, validation ISBN, backup giữ URL bìa; Chromium tra cứu không dấu/ISBN, grid/list/phân trang/chi tiết, dashboard Admin/CBTV và 360/390px. Bài này chủ động làm nguồn ảnh ngoài không khả dụng để kiểm fallback; đã kiểm live đủ 100 tài liệu: 62 ảnh nguồn, 38 minh họa, 0 ảnh hỏng, 0 request lỗi và 0 lỗi JavaScript/CSP trong lượt chạy. Kết quả chi tiết trong verification.md. Hồi quy lưu thông và ma trận layout nằm trong npm test.

## Chưa có bìa nguồn được chấp nhận

- UB-CAT-001 — Giáo trình Lập trình cơ sở ([ấn bản](https://openlibrary.org/books/OL25631619M)). Ảnh ghi Tin học cơ sở/2013, không khớp nhan đề và năm của bản ghi.
- UB-CAT-005 — Giáo trình Phương pháp tối ưu trong tin học ([ấn bản](https://openlibrary.org/books/OL24787031M)). Ảnh có mốc 2013, chưa khớp ấn bản 2011 trong thư mục.
- UB-CAT-006 — Giáo trình lý thuyết & thực hành tin học văn phòng: Excel XP ([ấn bản](https://openlibrary.org/books/OL27123329M)).
- UB-CAT-009 — Clean Code: A Handbook of Agile Software Craftsmanship ([ấn bản](https://openlibrary.org/books/OL34878707M)). Nguồn gắn ảnh không gian thư viện, không phải bìa Clean Code.
- UB-CAT-016 — Trí tuệ nhân tạo: Các phương pháp giải quyết vấn đề và kỹ thuật xử lý tri thức ([ấn bản](https://openlibrary.org/books/OL61936858M)).
- UB-CAT-021 — Data Mining: Concepts and Techniques ([ấn bản](https://openlibrary.org/books/OL53906542M)).
- UB-CAT-030 — The Art of Electronics South Asian Edition ([ấn bản](https://openlibrary.org/books/OL39918631M)).
- UB-CAT-040 — Mechatronics: A Foundation Course ([ấn bản](https://openlibrary.org/books/OL29126180M)).
- UB-CAT-046 — Calculus: Single Variable 5E Binder Ready Version with Calculus Online Print Text SV Set ([ấn bản](https://openlibrary.org/books/OL40068262M)).
- UB-CAT-053 — Discrete Mathematics and Its Application ([ấn bản](https://openlibrary.org/books/OL28781150M)).
- UB-CAT-056 — Kinh té̂ vi mô: lý thuyé̂t và thực té̂ ([ấn bản](https://openlibrary.org/books/OL959269M)).
- UB-CAT-057 — Kinh tế Việt Nam, 2008: một số vấn đề về điều hành kinh tế vĩ mô ([ấn bản](https://openlibrary.org/books/OL23973746M)).
- UB-CAT-058 — Quản trị học nhập môn: Introduction to management ([ấn bản](https://openlibrary.org/books/OL31754174M)).
- UB-CAT-059 — Quản trị dự án đà̂u tư ([ấn bản](https://openlibrary.org/books/OL1070338M)).
- UB-CAT-060 — Kinh te xí nghiệp: quản trị, đieu hành ([ấn bản](https://openlibrary.org/books/OL3228156M)).
- UB-CAT-061 — Quản trị nhân sự ([ấn bản](https://openlibrary.org/books/OL1387633M)).
- UB-CAT-066 — Dược lý học tâm thần: hóa liệu pháp trong một số rối loạn tâm thần ở trẻ em và thanh thiếu niên ([ấn bản](https://openlibrary.org/books/OL30630959M)).
- UB-CAT-067 — Giải phã̂u chức năng và ứng dụng chi trên, chi dưới ([ấn bản](https://openlibrary.org/books/OL3247267M)).
- UB-CAT-068 — Giải phã̂u tạo hình ([ấn bản](https://openlibrary.org/books/OL3069180M)).
- UB-CAT-069 — Y học khí hóa, y học thực nghiệm ([ấn bản](https://openlibrary.org/books/OL59741476M)).
- UB-CAT-070 — Y học cổ truyền: đông y ([ấn bản](https://openlibrary.org/books/OL62009120M)).
- UB-CAT-071 — Y học cổ truyền: đông y ([ấn bản](https://openlibrary.org/books/OL45196153M)).
- UB-CAT-076 — Tiếng Anh nhà hàng, khách sạn ([ấn bản](https://openlibrary.org/books/OL27121218M)).
- UB-CAT-077 — Tiếng Anh bán hàng ([ấn bản](https://openlibrary.org/books/OL27121214M)).
- UB-CAT-078 — Tiếng Anh tài xế ([ấn bản](https://openlibrary.org/books/OL27121216M)).
- UB-CAT-079 — Tiếng Anh ngân hàng ([ấn bản](https://openlibrary.org/books/OL27121217M)).
- UB-CAT-080 — Tiếng Anh kinh doanh ([ấn bản](https://openlibrary.org/books/OL27121219M)).
- UB-CAT-084 — Oxford Word Skills Basic Student Pack Without Answers Pack ([ấn bản](https://openlibrary.org/books/OL33545880M)).
- UB-CAT-085 — Practical English usage ([ấn bản](https://openlibrary.org/books/OL3853362M)).
- UB-CAT-086 — Kỹ năng só̂ng cho tuỏ̂i vị thành niên ([ấn bản](https://openlibrary.org/books/OL31670450M)).
- UB-CAT-087 — Kỹ năng viết trong quan hệ công chúng ([ấn bản](https://openlibrary.org/books/OL59735978M)).
- UB-CAT-088 — Kỹ năng hoạt động công đoàn: tài liệu dùng cho cán bộ công đoàn cơ sở trường học ([ấn bản](https://openlibrary.org/books/OL31088501M)).
- UB-CAT-094 — Từ điển truyện Kiều ([ấn bản](https://openlibrary.org/books/OL16941460M)).
- UB-CAT-095 — Truyện Kiều: bản Nôm cổ nhất Liễu Văn Đưong 1871 ([ấn bản](https://openlibrary.org/books/OL63907419M)).
- UB-CAT-096 — Truyện Kiều trong văn hóa Việt Nam ([ấn bản](https://openlibrary.org/books/OL61869533M)).
- UB-CAT-097 — A Brief History of Time: Updated Edition ([ấn bản](https://openlibrary.org/books/OL57853843M)).
- UB-CAT-098 — The alchemist: A comedy, first acted in the year 1610. By the King's Majesty's servants. With the allowance of the master of revels ([ấn bản](https://openlibrary.org/books/OL60489844M)).
- UB-CAT-099 — Pride and Prejudice ([ấn bản](https://openlibrary.org/books/OL47044678M)). Chưa có năm/ISBN hoặc dữ kiện đủ đối chiếu phiên bản ảnh.

Đã rà soát trực quan 66 ảnh ứng viên; loại 4 ảnh sai/chưa đủ căn cứ (UB-CAT-001, 005, 009, 099), giữ 62. Không dùng ảnh không gian thư viện để giả bìa Clean Code. Nguồn cộng đồng vẫn có thể cần CBTV đối chiếu sách thật.

## Toàn bộ nguồn thư mục và bìa

| Mã | Nhan đề | Tác giả/ghi trách nhiệm | Năm | ISBN-13 | Ấn bản nguồn | Bìa |
|---|---|---|---|---|---|---|
| UB-CAT-001 | Giáo trình Lập trình cơ sở | Dac-Nhuong Le (Lê Đắc Nhường) | 2011 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL25631619M) | Minh họa danh mục |
| UB-CAT-002 | Giáo trình Kỹ thuật lập trình | ThS Lê Đắc Nhường | 2011 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL24997300M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/6944005-L.jpg?default=false) |
| UB-CAT-003 | Cơ sở dữ liệu nâng cao: Advanced Database (Distributed Database, Object-Orient Database, Multimedia Database) | Dac-Nhuong Le (Lê Đắc Nhường) | 2015 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL25770918M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/7367607-L.jpg?default=false) |
| UB-CAT-004 | Giáo trình lý thuyết & thực hành tin học văn phòng: Microsoft Windowss XP | Nguyễn Đình Tê, Hoàng Đức Hải | 2008 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL27123334M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/10657034-L.jpg?default=false) |
| UB-CAT-005 | Giáo trình Phương pháp tối ưu trong tin học | Lê Đắc Nhường | 2011 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL24787031M) | Minh họa danh mục |
| UB-CAT-006 | Giáo trình lý thuyết & thực hành tin học văn phòng: Excel XP | Nguyễn Đình Tê, Hoàng Đức Hải | 2007 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL27123329M) | Minh họa danh mục |
| UB-CAT-007 | Giáo trình lý thuyết & thực hành tin học văn phòng: Powerpoint XP | Nguyễn Đình Tê, Hoàng Đức Hải | 2008 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL27123331M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/10657937-L.jpg?default=false) |
| UB-CAT-008 | Introduction to Algorithms | Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest | 1990 | 9780262031417 | [Open Library](https://openlibrary.org/books/OL2194069M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/6709987-L.jpg?default=false) |
| UB-CAT-009 | Clean Code: A Handbook of Agile Software Craftsmanship | Robert Martin | 2008 | 9780136083252 | [Open Library](https://openlibrary.org/books/OL34878707M) | Minh họa danh mục |
| UB-CAT-010 | The Pragmatic Programmer | Andrew Hunt; Dave Thomas | 2019 | 9780135957059 | [Open Library](https://openlibrary.org/books/OL27533114M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/10143650-L.jpg?default=false) |
| UB-CAT-011 | Database system concepts | Abraham Silberschatz, Henry F. Korth, S. Sudarshan | 1997 | 9780070447561 | [Open Library](https://openlibrary.org/books/OL1004304M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/54871-L.jpg?default=false) |
| UB-CAT-012 | Operating system concepts | Abraham Silberschatz, Peter Baer Galvin, Greg Gagne | 2003 | 9780471250609 | [Open Library](https://openlibrary.org/books/OL3704394M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/302591-L.jpg?default=false) |
| UB-CAT-013 | Computer networking: a top-down approach featuring the internet | James F. Kurose | 2005 | 9780321227355 | [Open Library](https://openlibrary.org/books/OL3303284M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/193126-L.jpg?default=false) |
| UB-CAT-014 | Computer organization and design: the hardware/software interface | John L. Hennessy, David A. Patterson | 1994 | 9781558602816 | [Open Library](https://openlibrary.org/books/OL1409029M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/6644252-L.jpg?default=false) |
| UB-CAT-015 | Code Complete | Steve McConnell | 2004 | 9780735619678 | [Open Library](https://openlibrary.org/books/OL7891116M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/15247726-L.jpg?default=false) |
| UB-CAT-016 | Trí tuệ nhân tạo: Các phương pháp giải quyết vấn đề và kỹ thuật xử lý tri thức | Nguyễn Thanh Thủy | 1995 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL61936858M) | Minh họa danh mục |
| UB-CAT-017 | Artificial intelligence: a modern approach | Stuart J. Russell and Peter Norvig ; contributing writers, John F. Canny ... [et al.] | 2003 | 9780137903955 | [Open Library](https://openlibrary.org/books/OL3702561M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/92018-L.jpg?default=false) |
| UB-CAT-018 | Pattern Recognition and Machine Learning | King-Sun Fu | 2012 | 9781461575689 | [Open Library](https://openlibrary.org/books/OL27957381M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/9345721-L.jpg?default=false) |
| UB-CAT-019 | Python for Data Analysis: How to Use Python and Data Science to Better Understand, Summarize, and Investigate your Data | Andrew Park | 2021 | 9781801779579 | [Open Library](https://openlibrary.org/books/OL34174172M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/12026380-L.jpg?default=false) |
| UB-CAT-020 | Machine Learning for Business Analytics: Concepts, Techniques and Applications with JMP Pro | Galit Shmueli; Peter C. Bruce; Mia L. Stephens; Muralidhara A; Nitin R. Patel | 2023 | 9781119903833 | [Open Library](https://openlibrary.org/books/OL39562206M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/13286249-L.jpg?default=false) |
| UB-CAT-021 | Data Mining: Concepts and Techniques | Jiawei Han; Micheline Kamber; Jian Pei | 2006 | 9780123739056 | [Open Library](https://openlibrary.org/books/OL53906542M) | Minh họa danh mục |
| UB-CAT-022 | The elements of statistical learning: data mining, inference, and prediction : with 200 full-color illustrations | Trevor Hastie, Robert Tibshirani, Jerome Friedman | 2001 | 9780387952840 | [Open Library](https://openlibrary.org/books/OL15507937M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/15226287-L.jpg?default=false) |
| UB-CAT-023 | Speech and language processing: an introduction to natural language processing, computational linguistics, and speech recognition | Daniel Jurafsky and James H. Martin | 2000 | 9780130950697 | [Open Library](https://openlibrary.org/books/OL59416M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/85431-L.jpg?default=false) |
| UB-CAT-024 | Reinforcement Learning | edited by Richard S. Sutton | 1992 | 9781461366089 | [Open Library](https://openlibrary.org/books/OL27085105M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/8714466-L.jpg?default=false) |
| UB-CAT-025 | Hands-On Machine Learning with R | Brad Boehmke; Brandon M. Greenwell | 2019 | 9781138495685 | [Open Library](https://openlibrary.org/books/OL28042480M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/9426092-L.jpg?default=false) |
| UB-CAT-026 | Fundamentals of Electric Circuits, Second Edition (Book & CD-ROM) | Charles Alexander; Matthew Sadiku | 2004 | 9780073048352 | [Open Library](https://openlibrary.org/books/OL7306771M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/65647-L.jpg?default=false) |
| UB-CAT-027 | Microelectronic circuits | Adel S. Sedra, Kenneth C. Smith | 1991 | 9780030516481 | [Open Library](https://openlibrary.org/books/OL1866115M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/4028593-L.jpg?default=false) |
| UB-CAT-028 | Electronic devices and circuit theory | Robert Boylestad, Louis Nashelsky | 1982 | 9780132503242 | [Open Library](https://openlibrary.org/books/OL4269673M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/15128629-L.jpg?default=false) |
| UB-CAT-029 | Digital design: principles and practices | John F. Wakerly | 1994 | 9780132114592 | [Open Library](https://openlibrary.org/books/OL1431837M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/89341-L.jpg?default=false) |
| UB-CAT-030 | The Art of Electronics South Asian Edition | Paul Horowitz; Winfield Hill | 2006 | 9780521689175 | [Open Library](https://openlibrary.org/books/OL39918631M) | Minh họa danh mục |
| UB-CAT-031 | Principles of electric machines and power electronics | P.C. Sen | 1989 | 9780471850847 | [Open Library](https://openlibrary.org/books/OL2530246M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/4142177-L.jpg?default=false) |
| UB-CAT-032 | Signals and systems | Alan V. Oppenheim, Alan S. Willsky with Ian T. Young | 1983 | 9780138097318 | [Open Library](https://openlibrary.org/books/OL3782446M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/14380640-L.jpg?default=false) |
| UB-CAT-033 | Power electronics: converters, applications, and design | Ned Mohan, Tore M. Undeland, William P. Robbins | 2003 | 9780471226932 | [Open Library](https://openlibrary.org/books/OL3563566M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/302229-L.jpg?default=false) |
| UB-CAT-034 | Digital signal processing | Alan V. Oppenheim and Ronald W. Schafer | 1975 | 9780132146357 | [Open Library](https://openlibrary.org/books/OL5054949M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/89350-L.jpg?default=false) |
| UB-CAT-035 | Electric machinery fundamentals | Stephen J. Chapman | 2012 | 9780073529547 | [Open Library](https://openlibrary.org/books/OL24893437M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/12774965-L.jpg?default=false) |
| UB-CAT-036 | Engineering mechanics--statics | R.C. Hibbeler | 1986 | 9780023546709 | [Open Library](https://openlibrary.org/books/OL14705359M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/5293291-L.jpg?default=false) |
| UB-CAT-037 | Engineering Mechanics - Dynamics (11th Edition) | R. C. Hibbeler | 2006 | 9780132215046 | [Open Library](https://openlibrary.org/books/OL9509322M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/1111536-L.jpg?default=false) |
| UB-CAT-038 | Mechanics of Materials: An Integrated Learning System | Timothy A. Philpot | 2008 | 9780470044384 | [Open Library](https://openlibrary.org/books/OL10278591M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/2423440-L.jpg?default=false) |
| UB-CAT-039 | Mechanical engineering design | Joseph E. Shigley, Charles R. Mischke, Richard G. Budynas | 2004 | 9780072520361 | [Open Library](https://openlibrary.org/books/OL3685917M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/1084281-L.jpg?default=false) |
| UB-CAT-040 | Mechatronics: A Foundation Course | Clarence W. de Silva | 2010 | 9781420082128 | [Open Library](https://openlibrary.org/books/OL29126180M) | Minh họa danh mục |
| UB-CAT-041 | Theory of Machines and Mechanisms | John J. Uicker; Gordon R. Pennock; Joseph E. Shigley | 2003 | 9780195155983 | [Open Library](https://openlibrary.org/books/OL7390273M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/1127303-L.jpg?default=false) |
| UB-CAT-042 | Fundamentals of fluid mechanics | Bruce R. Munson, Donald F. Young, Theodore H. Okiishi | 1990 | 9780471855262 | [Open Library](https://openlibrary.org/books/OL2215231M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/4094409-L.jpg?default=false) |
| UB-CAT-043 | Fundamentals of Thermodynamics | Claus Borgnakke; Richard E. Sonntag | 2020 | 9781119723653 | [Open Library](https://openlibrary.org/books/OL30108598M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/10433853-L.jpg?default=false) |
| UB-CAT-044 | Manufacturing engineering and technology | Serope Kalpakjian | 1995 | 9780201538465 | [Open Library](https://openlibrary.org/books/OL1114870M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/3886752-L.jpg?default=false) |
| UB-CAT-045 | Introduction to Robotics: Analysis, Control, Applications 3rd Edition | Saeed B. Niku | 2020 | 9781119527626 | [Open Library](https://openlibrary.org/books/OL28693558M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/13301824-L.jpg?default=false) |
| UB-CAT-046 | Calculus: Single Variable 5E Binder Ready Version with Calculus Online Print Text SV Set | Deborah Hughes-Hallett | 2011 | 9781118141854 | [Open Library](https://openlibrary.org/books/OL40068262M) | Minh họa danh mục |
| UB-CAT-047 | Linear algebra and its applications | David C. Lay | 1994 | 9780201520316 | [Open Library](https://openlibrary.org/books/OL1421531M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/13054058-L.jpg?default=false) |
| UB-CAT-048 | Fundamentals of physics | David Halliday, Robert Resnick, Jearl Walker | 2005 | 9780471429616 | [Open Library](https://openlibrary.org/books/OL3686327M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/1246724-L.jpg?default=false) |
| UB-CAT-049 | University physics | Francis W. Sears, Mark W. Zemansky, Hugh D. Young | 1987 | 9780201066814 | [Open Library](https://openlibrary.org/books/OL22456713M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/8349382-L.jpg?default=false) |
| UB-CAT-050 | Introduction to probability and statistics. | William Mendenhall | 1967 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL5541481M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/14989820-L.jpg?default=false) |
| UB-CAT-051 | Mathematical Methods for Physicists | George B. Arfken; Hans J. Weber; Frank E. Harris | 2012 | 9789381269558 | [Open Library](https://openlibrary.org/books/OL32884520M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/11516048-L.jpg?default=false) |
| UB-CAT-052 | Differential equations | C. Henry Edwards, David E. Penney | 2003 | 9780130673374 | [Open Library](https://openlibrary.org/books/OL3687032M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/84081-L.jpg?default=false) |
| UB-CAT-053 | Discrete Mathematics and Its Application | Kenneth H. Rosen | 2011 | 9780077431440 | [Open Library](https://openlibrary.org/books/OL28781150M) | Minh họa danh mục |
| UB-CAT-054 | Introduction to electrodynamics | David J. Griffiths | 1999 | 9780138053260 | [Open Library](https://openlibrary.org/books/OL387513M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/15250790-L.jpg?default=false) |
| UB-CAT-055 | Classical mechanics | Tom W.B. Kibble and Frank H. Berkshire | 2004 | 9781860944246 | [Open Library](https://openlibrary.org/books/OL3303172M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/916098-L.jpg?default=false) |
| UB-CAT-056 | Kinh té̂ vi mô: lý thuyé̂t và thực té̂ | Nguyẽ̂n Văn Thanh, Nguyẽ̂n Đại Thá̆ng, Nguyẽ̂n Duy Bột | 1994 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL959269M) | Minh họa danh mục |
| UB-CAT-057 | Kinh tế Việt Nam, 2008: một số vấn đề về điều hành kinh tế vĩ mô | chủ biên, Nguyễn Kế Tuấn | 2009 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL23973746M) | Minh họa danh mục |
| UB-CAT-058 | Quản trị học nhập môn: Introduction to management | Trà̂n Sĩ Hải | 2004 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL31754174M) | Minh họa danh mục |
| UB-CAT-059 | Quản trị dự án đà̂u tư | Nguyẽ̂n Xuân Thủy | 1993 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL1070338M) | Minh họa danh mục |
| UB-CAT-060 | Kinh te xí nghiệp: quản trị, đieu hành | Lê Khoa | 1972 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL3228156M) | Minh họa danh mục |
| UB-CAT-061 | Quản trị nhân sự | biên soạn, Trà̂n Kim Dung | 1992 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL1387633M) | Minh họa danh mục |
| UB-CAT-062 | Principles of economics | Alfred Marshall | 1997 | 9781573921404 | [Open Library](https://openlibrary.org/books/OL658177M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/6962999-L.jpg?default=false) |
| UB-CAT-063 | Marketing management | Philip Kotler, Peggy Cunningham | 2004 | 9780130397133 | [Open Library](https://openlibrary.org/books/OL22491071M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/13673341-L.jpg?default=false) |
| UB-CAT-064 | Corporate finance | Stephen A. Ross, Randolph W. Westerfield, Jeffrey Jaffe | 2002 | 9780072338799 | [Open Library](https://openlibrary.org/books/OL3945792M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/1082991-L.jpg?default=false) |
| UB-CAT-065 | The Lean Startup: How Today's Entrepreneurs Use Continuous Innovation to Create Radically Successful Businesses | Eric Ries | 2011 | 9780307887894 | [Open Library](https://openlibrary.org/books/OL24982481M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/7104760-L.jpg?default=false) |
| UB-CAT-066 | Dược lý học tâm thần: hóa liệu pháp trong một số rối loạn tâm thần ở trẻ em và thanh thiếu niên | Nguyễn Văn Siêm, chủ biên, Cao Tiến Đức | 2011 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL30630959M) | Minh họa danh mục |
| UB-CAT-067 | Giải phã̂u chức năng và ứng dụng chi trên, chi dưới | Đõ̂ Xuân Hợp | 1981 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL3247267M) | Minh họa danh mục |
| UB-CAT-068 | Giải phã̂u tạo hình | Lương Xuân Nhị | 1978 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL3069180M) | Minh họa danh mục |
| UB-CAT-069 | Y học khí hóa, y học thực nghiệm | Nguyễn Phương Anh | 1990 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL59741476M) | Minh họa danh mục |
| UB-CAT-070 | Y học cổ truyền: đông y | [chịu trách nhiệm biên soạn, Trần Thúy, Phạm Duy Nhạc, Hoàng Bảo Châu] | 1999 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL62009120M) | Minh họa danh mục |
| UB-CAT-071 | Y học cổ truyền: đông y | Trường đại học y khoa Hà Nội. Bộ môn y học cỏ̂ truyè̂n dân tộc | 2008 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL45196153M) | Minh họa danh mục |
| UB-CAT-072 | Gray's anatomy for students | Richard L. Drake, Wayne Vogl, Adam W.M. Mitchell ; illustrations by Richard Tibbitts and Paul Richardson | 2005 | 9780443066122 | [Open Library](https://openlibrary.org/books/OL21188090M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/13140513-L.jpg?default=false) |
| UB-CAT-073 | Textbook of medical physiology | Arthur C. Guyton, John E. Hall | 2006 | 9780721602400 | [Open Library](https://openlibrary.org/books/OL18228327M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/5405468-L.jpg?default=false) |
| UB-CAT-074 | Lehninger principles of biochemistry | David L. Nelson, Michael M. Cox | 2005 | 9780716743392 | [Open Library](https://openlibrary.org/books/OL3313607M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/455859-L.jpg?default=false) |
| UB-CAT-075 | Basic And Clinical Pharmacology | Bertram G. Katzung | 2004 | 9780071440974 | [Open Library](https://openlibrary.org/books/OL9255309M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/4946724-L.jpg?default=false) |
| UB-CAT-076 | Tiếng Anh nhà hàng, khách sạn | Thái Thanh Bảy, Vũ Minh Thường, Hoàng Yến biên soạn | 2008 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL27121218M) | Minh họa danh mục |
| UB-CAT-077 | Tiếng Anh bán hàng | Thái Thanh Bảy, Vũ Minh Thường, Hoàng Yến biên soạn | 2008 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL27121214M) | Minh họa danh mục |
| UB-CAT-078 | Tiếng Anh tài xế | Thái Thanh Bảy, Vũ Minh Thường, Hoàng Yến biên soạn | 2008 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL27121216M) | Minh họa danh mục |
| UB-CAT-079 | Tiếng Anh ngân hàng | Thái Thanh Bảy, Vũ Minh Thường, Hoàng Yến biên soạn | 2008 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL27121217M) | Minh họa danh mục |
| UB-CAT-080 | Tiếng Anh kinh doanh | Thái Thanh Bảy, Vũ Minh Thường, Hoàng Yến biên soạn | 2008 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL27121219M) | Minh họa danh mục |
| UB-CAT-081 | English Grammar in Use - Practice Exercises: Tenses | Leszek Smutek; Anna Stefanowicz-Kocol | 2012 | 9781478219811 | [Open Library](https://openlibrary.org/books/OL27610349M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/9060023-L.jpg?default=false) |
| UB-CAT-082 | Essential Grammar in Use: A self-study reference and practice book for elementary learners of English | Raymond Murphy; Lelio Pallini; Helen Naylor | 2015 | 9781107480537 | [Open Library](https://openlibrary.org/books/OL26096424M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/11534992-L.jpg?default=false) |
| UB-CAT-083 | English vocabulary in use: elementary | Mike McCarthy, Felicity O'Dell | 1999 | 9780521599573 | [Open Library](https://openlibrary.org/books/OL22487879M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/8084684-L.jpg?default=false) |
| UB-CAT-084 | Oxford Word Skills Basic Student Pack Without Answers Pack | Ruth Gairns; Stuart Redman; Oxford Editors | 2016 | 9780194526180 | [Open Library](https://openlibrary.org/books/OL33545880M) | Minh họa danh mục |
| UB-CAT-085 | Practical English usage | Michael Swan | 1981 | 9780194311854 | [Open Library](https://openlibrary.org/books/OL3853362M) | Minh họa danh mục |
| UB-CAT-086 | Kỹ năng só̂ng cho tuỏ̂i vị thành niên | Nguyẽ̂n Thị Oanh | 2005 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL31670450M) | Minh họa danh mục |
| UB-CAT-087 | Kỹ năng viết trong quan hệ công chúng | chủ biên: Nguyễn Diệu Linh | 2011 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL59735978M) | Minh họa danh mục |
| UB-CAT-088 | Kỹ năng hoạt động công đoàn: tài liệu dùng cho cán bộ công đoàn cơ sở trường học | Tất Thùy Lương | 2011 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL31088501M) | Minh họa danh mục |
| UB-CAT-089 | Atomic Habits: An Easy & Proven Way to Build Good Habits & Break Bad Ones | James Clear | 2018 | 9781804220207 | [Open Library](https://openlibrary.org/books/OL36647151M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/12539702-L.jpg?default=false) |
| UB-CAT-090 | Deep Work: Rules for Focused Success in a Distracted World | Cal Newport | 2016 | 9781455586691 | [Open Library](https://openlibrary.org/books/OL26314691M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/14859612-L.jpg?default=false) |
| UB-CAT-091 | Dế mèn phiêu lưu ký | Tô Hoài ; minh họa, Tạ Huy Long | 2009 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL27128736M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/15204917-L.jpg?default=false) |
| UB-CAT-092 | Tôi thấy hoa vàng trên cỏ xanh: truyện dài | Nguyễn Nhật Ánh ; Đỗ hoàng Tương minh họa | 2011 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL45336742M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/15095300-L.jpg?default=false) |
| UB-CAT-093 | Nhà giả kim | Paulo Coelho ; Lê Chu Cầu dịch ; Thanh Vũ minh họa | 2016 | 9786046948506 | [Open Library](https://openlibrary.org/books/OL37063643M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/12634885-L.jpg?default=false) |
| UB-CAT-094 | Từ điển truyện Kiều | Đào Duy Anh | 2007 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL16941460M) | Minh họa danh mục |
| UB-CAT-095 | Truyện Kiều: bản Nôm cổ nhất Liễu Văn Đưong 1871 | Nguyễn Du ; Nguyễn Quảng Tuân, phiên âm và khảo đính | 2002 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL63907419M) | Minh họa danh mục |
| UB-CAT-096 | Truyện Kiều trong văn hóa Việt Nam | Tản Đà, Lưu Trọng Lư ; Nguyễn Hương Mai sưu tầm và tuyển chọn | 2013 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL61869533M) | Minh họa danh mục |
| UB-CAT-097 | A Brief History of Time: Updated Edition | Stephen Hawking | 1988 | 9780857501004 | [Open Library](https://openlibrary.org/books/OL57853843M) | Minh họa danh mục |
| UB-CAT-098 | The alchemist: A comedy, first acted in the year 1610. By the King's Majesty's servants. With the allowance of the master of revels | Ben Jonson | 1732 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL60489844M) | Minh họa danh mục |
| UB-CAT-099 | Pride and Prejudice | Jane Austen | Chưa xác định | Chưa xác định | [Open Library](https://openlibrary.org/books/OL47044678M) | Minh họa danh mục |
| UB-CAT-100 | To Kill a Mockingbird | Harper Lee | 1960 | Chưa xác định | [Open Library](https://openlibrary.org/books/OL26467746M) | [Bìa theo ấn bản](https://covers.openlibrary.org/b/id/14351077-L.jpg?default=false) |

Ảnh cục bộ đóng gói: 7 file, tổng 385.776 byte (khoảng 377 KiB): 4 minh họa SVG và 3 kích thước của cùng một ảnh hero. Không lưu 62 bìa bên ngoài trong Git; dung lượng tải phụ thuộc nguồn và kích thước ảnh, không báo tổng file cục bộ cho các URL đó.
