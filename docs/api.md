# API UniBorrow thư viện

API cùng origin, JSON; lỗi `{message}` vàHTTP400/401/403/404/409. Không trả SQL/secrets. POST/PATCH/DELETE cần cookie vàheader `X-CSRF-Token`; gọiGET `/api/auth/me` trước, dùngtokenmới sau login/register. Cookieub_session HttpOnly, SameSite=Lax, Secure khi production; không localStorage.

Địa chỉ nội bộ hiện cấu hình `http://uniborrow.com`; trước khi Windows hosts được thiết lập bằng Administrator, dùng `http://localhost` trên cổng 80. Mọi URL API vẫn tương đối `/api/...`, không cần sửa route khi đổi tên miền. APP_ORIGIN và APP_ORIGIN_ALIASES cho phép chính xác các địa chỉ; Origin của thao tác ghi phải đồng thời khớp origin nhận request. Không bật CORS chéo site, cookie không gán Domain. Xem docs/TEN_MIEN_VA_GIAO_DIEN.md.

## Tài khoản

- GET /api/auth/me →{user,csrfToken,today} (todayViệtNam).
- POST /api/auth/register {name,email,password}: chỉ reader, nhómstudent chưa xác minh. Không tự cấpadmin/CBTV/nhóm ưu đãi.
- POST /api/auth/login {email,password}; POST /api/auth/logout.
- GET /api/profile: hồ sơ vàthẻ của ngườiđăng nhập.

Quyền: Reader=bạn đọc chỉ dữ liệumình; Staff=admin/librarian; Admin=quảntrị cấp quyền. /admin kiểmquyền backend.

## Danh mục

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
