# API UniBorrow thư viện

API cùng origin, JSON; lỗi `{message}` vàHTTP400/401/403/404/409. Không trả SQL/secrets. POST/PATCH/DELETE cần cookie vàheader `X-CSRF-Token`; gọiGET `/api/auth/me` trước, dùngtokenmới sau login. Cookieub_session HttpOnly, SameSite=Lax, Secure khi production; không localStorage.

Địa chỉ nội bộ hiện cấu hình `http://uniborrow.com`; trước khi Windows hosts được thiết lập bằng Administrator, dùng `http://localhost` trên cổng 80. Mọi URL API vẫn tương đối `/api/...`, không cần sửa route khi đổi tên miền. APP_ORIGIN và APP_ORIGIN_ALIASES cho phép chính xác các địa chỉ; Origin của thao tác ghi phải đồng thời khớp origin nhận request. Không bật CORS chéo site, cookie không gán Domain. Xem docs/TEN_MIEN_VA_GIAO_DIEN.md.

## Tài khoản

- GET /api/auth/me →{user,csrfToken,today} (todayViệtNam).
- POST /api/auth/register đã bị loại bỏ: 404, không tạo users. Không có API đăng ký công khai thay thế.
- POST /api/auth/login {email,password}; POST /api/auth/logout. Sinh viên cần liên kết student_accounts → students với cả hai is_active=1, kiểm tra bằng users.id. Sai mật khẩu:401; sinh viên thiếu liên kết/bị khóa:403. Middleware kiểm tra lại mỗi request có phiên, xóa session/cookie nếu mất điều kiện. Admin/CBTV và nhóm bạn đọc khác giữ quyền.
- GET /api/profile: hồ sơ vàthẻ của ngườiđăng nhập.

Quyền: Reader=bạn đọc chỉ dữ liệumình; Staff=admin/librarian; Admin=quảntrị cấp quyền. /admin kiểmquyền backend.

## Danh mục

Metadata ảnh mới: cover_image_path (URL cục bộ), cover_image_source, cover_image_alt, cover_image_kind (official/illustration). Client không được gán đường dẫn tùy ý qua CRUD tài liệu. API danh sách vẫn trả array để tương thích; UI lọc/sắp xếp/phân trang thật phía trình duyệt. Chi tiết bổ sung borrowing_policy cho chính bạn đọc đăng nhập và related từ danh mục thật; không thay điều kiện mượn.

- POST /api/documents/:id/cover: Staff + CSRF, body binary với Content-Type image/jpeg, image/png hoặc image/webp; query source, alt?, kind=official|illustration, rights_confirmed=true. Giới hạn 5 MB/24 triệu pixel, từ chối ảnh động/file giả/SVG; lưu WebP dưới tên UUID. Không nhận URL tải ngoài.
- PATCH /api/documents/:id/cover: Staff + CSRF, JSON {source,alt,kind,rights_confirmed:true}, chỉ sửa metadata khi đã có ảnh.
- DELETE /api/documents/:id/cover: Staff + CSRF, xóa bìa và dùng fallback minh họa; giữ nguyên tài liệu/bản/lịch sử.
- GET /media/covers/:UUID.webp: ảnh công khai của đầu tài liệu, không phục vụ file tùy ý trong thư mục upload.
- GET /login: giao diện đăng nhập, giữ cơ chế /api/auth/* cũ.

GET /api/stats bổ sung available_copies, borrowed_copies, awaiting_shelving, pending_renewals, active_reservations và charts {copies,readers,categories,checkouts,returns}. Chỉ Staff; số liệu từ SQL thật. returns ghi nhận tiếp nhận trả vật lý, không tự tính khoản mất/hỏng được đóng là đã nhận lại tài liệu.

| Method | Route | Quyền / dữ liệu |
|---|---|---|
|GET|/api/documents|Công khai, q/category; trảmetadata+sốbản sẵn sàng+tổng+lượtmượn|
|GET|/api/documents/:id|Công khai, metadata vàcopies (ĐKCB/vịtrí/tìnhtrạng)|
|POST|/api/documents|Staff, code/title/author/category; isbn,issn,keywords,publisher,publication_place,publication_year,language,format,ddc,cutter,course_code,description,active|
|PATCH|/api/documents/:id|Staff, cùngbody đầyđủnhưPOST|
|DELETE|/api/documents/:id|Staff, ngừnglưuthông,khôngxóalịch sử|
|POST|/api/documents/:id/copies|Staff, accession/location; tạo available|
|PATCH|/api/copies/:id|Staff, accession/location/status available hoặcunavailable; khôngsửabảnđangmượn/giữchỗ|
|POST|/api/copies/:id/shelve|Staff, chỉawaiting_shelving →available/reserved|

category: textbook/specialist/general/reference_only. Mãcode/ĐKCBduynhất. Không thêm quy địnhISBNchecksum ngoàiPDF.

## Bạn đọc/thẻ/quyền

GET /api/readers (Staff): danh sách không password.
PATCH /api/readers/:id (Staff): reader_code,reader_type(student/faculty/researcher/other),verified boolean,unit,class_name,phone,subject; card:{code,valid_from,valid_until,status active/blocked}. Kiểmngày thật/thứtự/ngày hiệu lực,trùngmã vàquan hệ.
PATCH /api/users/:id/role (Admin): {role:'reader'|'librarian'}, không đổiAdmin; thu hồiphiêncủangườibịđổiquyền.

## Phiếu và khoản mượn

| Method | Route | Quyền / body |
|---|---|---|
|GET|/api/requests và/:id|Readerchỉmình;Staffmọiphiếu,nesteditems|
|POST|/api/requests|Reader, {items:[{document_id,quantity}],agreement:true,note?}|
|POST|/api/counter-requests|Staff, thêmuser_id cùngbodyphiếu|
|POST|/api/requests/:id/cancel|Readerchủphiếu,chỉpending|
|PATCH|/api/requests/:id/find|Staff,{assignments:[{item_id,copy_id,in_subject:boolean}]}|
|PATCH|/api/requests/:id/status|Staff,{status:'approved'|'rejected'};pendingmớiđổi,duyệtcầnđủbảnđãtìm|
|POST|/api/requests/:id/checkout|Staff,{card_presented:true,received_confirmed:true};approvedmớiđượcgiao|
|GET|/api/loans|Readerchỉmình;Staffmọikhoản;hạnriêng/state/overdue|
|POST|/api/loans/:id/receive|Staff,borrowed→received|
|POST|/api/loans/:id/inspect|Staff,{condition:'normal'|'damaged',note?};normalđóngkhoảnvàawaiting_shelving;damagedcầnnote|
|POST|/api/loans/:id/incident|Staff,{kind:'lost'|'damaged',note};giữkhoảnincidentmở|
|GET|/api/incidents|Staff|
|POST|/api/incidents/:id/resolve|Staff,{resolution,returned:boolean};đóngkhoản,returnedtrue→chờxếp giá;falsegiữlost/damaged|

Giao kiểm thẻ/nhóm/quotatổng vàtừngloại trongtransaction. Mộtphiếu1–30bản; khôngdùnggiớihạnphiếuthayquota. pending/approved khôngtạo khoảnthực. Phiếureturnedkhi mọi khoản đãkếtthúc. closed_at NULL vẫn tínhquota dùreceived/incident/quá hạn. Khôngcho haiopenloan cùngcopy. Phiếubịreject/cancelvẫn giữ.

## Gia hạn/đặt trước

- GET /api/renewals: Readerchỉmình/Stafftấtcả.
- POST /api/loans/:id/renew (Readerchủkhoản): tạo pending, chặnsai loại/hết lượt/quá hạn/vôhạn;không tựgia hạn.
- POST /api/renewals/:id/process (Staff): {approve:boolean,card_presented:true} nếuđồngý;{approve:false,reason} đểtừchối. Kiểmtoàn bộđiềukiệnhiệntại,cộng3ngàytừhạn cũ,ghi old_due/new_due/audit.
- GET /api/reservations (Readerchỉmình/Stafftấtcả).
- POST /api/reservations (Reader):{document_id}; waiting→ready khi có bảnavailable;hàngchờtheoid. Mỗingười1lượtđanghoạtđộng/đầutài liệu.
- POST /api/reservations/:id/cancel:chủlượt hoặcStaff,cancelvàphâncônglạibảnnhấtquán.
- Khi giao bảnreserved chỉchủlượtreadyđượcnhận,đổilượtfulfilled;không tựhếthạn/phạt.

## Quá hạn/báo cáo

GET /api/overdue (Staff): due_date<todayViệtNam,closed_atNULL;dueNULLkhôngquá hạn.
POST /api/notices (Staff):{user_id,title,body},chỉngườicókhoảnquá hạn,snapshot vàhạnphảnhồi+3ngày.
GET /api/notices:Readerchỉmình/Staffmọithông báo. Khôngemailngoài.
GET /api/stats (Staff):documents,copies,requests,active_loans,overdue vàsố phiếutheostatus;đếmphiếuduy nhất.
GET /api/events (Staff):1000sựkiệngầnnhất,actor/thời điểm/details;không password/session.

BM.01–05 rendertronggiao diệnCBTV bằngAPIcóquyền,văn bảnđộng dùngtextContent,khôngHTMLngười dùng. NútIn dùngtrìnhduyệt,khôngtíchhợpdịchvụngoài.

Bản đã hoàn tất xử lý mất/hỏng nhưng sau đó được tìm lại/sửa chữa: Staff dùngPOST `/api/copies/:id/recover` với `{condition_confirmed:true,note}`. Chỉ bảnlost/damaged không còn khoảnmượnmở đượcphép; chuyểnchờxếpgiá vàghi audit, khôngtựavailable. Giao diệnChi tiếtcóbướcXácnhậnphụchồi tươngứng.

## Bìa liên kết và tìm không dấu

GET /api/documents?q=... chuẩn hóa dấu tiếng Việt/đ ở cả từ khóa và dữ liệu; tìm tên, tác giả, ISBN, mã và metadata như trước. Quyền không đổi. Bộ seed có thể lưu URL trực tiếp HTTPS covers.openlibrary.org/b/id/ID-L.jpg?default=false trong cover_image_path; không nhận URL tùy ý ở API upload, không server fetch. CSP cho phép host Covers cùng archive.org/*.archive.org để theo chuyển hướng lưu ảnh của nguồn, giao diện có fallback local. DELETE hoặc thay ảnh liên kết chỉ cập nhật metadata, không xóa file bên ngoài. Backup lưu URL trong bảng documents, không tải/mirror bìa bên ngoài.

## Danh sách sinh viên (migration 004)

Không có API để sinh viên sửa MSSV/liên kết/nhóm hoặc tự tạo tài khoản. Hai bảng students/student_accounts có UNIQUE hai phía, FK tới users và students; không lưu mật khẩu lặp. Admin hiện có giao diện và API quản trị trạng thái theo ID, xem STUDENT_ADMIN.md. Tạo phiếu/kiểm thẻ kiểm lại trạng thái trong transaction dưới khóa hàng. Giữ cookie HttpOnly, MySQL session, CSRF và scrypt. Chi tiết seed, các cờ trạng thái và file bàn giao riêng: [STUDENT_DEMO.md](STUDENT_DEMO.md).

## Quản trị sinh viên (Admin only)

- GET /api/students?q=&status=&page=1: tìm tên không dấu/MSSV/email, q tối đa100, status rỗng/active/inactive; trả {items,total,page,pageSize:20}. Inactive gồm khóa hoặc liên kết chưa hợp lệ. Không trả mật khẩu/token. Các ký tự %, _ và ! trong tìm kiếm là ký tự thường.
- PATCH /api/students/:id/status + CSRF: chỉ nhận {is_active:boolean}. Bật/tắt cả students.is_active và student_accounts.is_active; thu hồi sessions khi đổi trạng thái (khóa luôn thu hồi nếu còn phiên), ghi nhật ký actor/ID/trạng thái trước/sau. Không sửa MSSV/email/mật khẩu/nhóm/liên kết/thẻ. Cùng trạng thái: changed=false và không lặp nhật ký.
- Chưa đăng nhập401; CBTV/bạn đọc403; đầu vào sai400; không có sinh viên404; liên kết không hợp lệ hoặc tài khoản không phải reader/student409. Không cho khóa Admin/CBTV bằng API này.

Database chính đã áp dụng migration004 sau backup/restore và chạy thử trên bản phục hồi. Theo yêu cầu tiếp theo đã nhập100 tài khoản mô phỏng bằng CLI riêng có backup/restore; không có endpoint đăng ký công khai hoặc API cho sinh viên tự tạo tài khoản. Xem [STUDENT_ADMIN.md](STUDENT_ADMIN.md) để vận hành.
