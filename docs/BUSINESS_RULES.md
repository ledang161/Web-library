# BUSINESS RULES — CHÍNH SÁCH ĐÃ ĐƯỢC CHỦ DỰ ÁN XÁC NHẬN

Ngày cập nhật: 12/12/2026. Phạm vi: UniBorrow quản lý thư viện và tài liệu vật lý. Nguồn: quy trình QT.03.TV.DV (PDF 14 trang đã đọc) và xác nhận nghiệp vụ của chủ dự án trong chat hiện tại. Khi PDF có chỗ mâu thuẫn/thiếu, quyết định xác nhận dưới đây là căn cứ triển khai. Không cần hỏi lại các quyết định này.

## 1. Phân quyền và phân nhóm

Ba vai trò ứng dụng: quản trị viên, cán bộ thư viện (CBTV), bạn đọc. Nhóm bạn đọc là sinh viên, cán bộ/giảng viên, nghiên cứu viên, khác; không đồng nhất nhóm chính sách với quyền quản trị.
CBTV xác minh nhóm và thẻ, bạn đọc không tự đổi nhóm để hưởng chính sách. Đăng nhập không thay thế xuất trình thẻ. Tại quầy phải ghi nhận CBTV kiểm tra thẻ/tài liệu, thời điểm và kết quả; chỉ cho mượn với thẻ hợp lệ.

## 2. Hạn mức và thời hạn mượn về nhà

Đơn vị hạn mức là số cuốn/bản vật lý, tính tổng đang mượn chưa hoàn tất thủ tục thu hồi, qua mọi phiếu. Bao gồm đang gia hạn, quá hạn và chưa hoàn tất thu hồi; phiếu chưa cho mượn thực tế không tính. Kiểm tra lại tại thời điểm giao, khóa dữ liệu bạn đọc để nhiều phiếu đồng thời không vượt hạn mức.

| Nhóm | Loại | Tối đa | Hạn trả từ ngày cho mượn thực tế | Gia hạn |
|---|---|---:|---|---|
|Sinh viên|Giáo trình|10|150 ngày|Không|
|Sinh viên|Tham khảo chuyên ngành|5|90 ngày|Tối đa 2 lần × 3 ngày|
|Sinh viên|Tham khảo thông thường|3|15 ngày|Không|
|Cán bộ/giảng viên|Giáo trình|10|Thuộc bộ môn: vô hạn; ngoài bộ môn: 150 ngày|Khoản có hạn không gia hạn|
|Cán bộ/giảng viên|Tham khảo chuyên ngành|5|Thuộc bộ môn: vô hạn; ngoài bộ môn: 90 ngày|Khoản có hạn: 2 lần × 3 ngày|
|Cán bộ/giảng viên|Tham khảo thông thường|5|15 ngày|2 lần × 3 ngày|
|Nghiên cứu viên|Giáo trình|5|150 ngày|Không|
|Nghiên cứu viên|Tham khảo chuyên ngành|10|30 ngày|2 lần × 3 ngày|
|Nghiên cứu viên|Tham khảo thông thường|10|15 ngày|Không|
|Khác|Tổng mọi loại cho phép mượn|3|Tối đa 15 ngày|Không|
|Mọi nhóm|Không cho mượn về nhà|0|Không áp dụng|Không|

Sinh viên đồng thời tuân thủ: giáo trình ≤10; chuyên ngành ≤5; thông thường ≤3; chuyên ngành + thông thường ≤5; tổng mọi loại ≤10. Đây là cách chủ dự án giải quyết mâu thuẫn 5/10 trong PDF, không phải suy luận rằng PDF tự ghi tổng10.

Ví dụ được duyệt: (giáo trình, chuyên ngành, thông thường) (10,0,0), (5,5,0), (7,0,3). Không hợp lệ: (0,6,0), (0,0,4), (10,1,0). Cũng phải chặn (0,5,1) vì tổng không phải giáo trình >5.

CBTV phải xác nhận theo từng tài liệu/khoản mượn có thuộc bộ môn giảng dạy không; không cho bạn đọc tự chọn để nhận thời hạn vô hạn. Thời hạn ngoài bộ môn là quy định UniBorrow bổ sung, không ghi nhầm là nguyên văn PDF. Khoản vô hạn có due_date NULL, không có ngày quá hạn giả và không cần gia hạn.

Tài liệu quý hiếm, nội sinh, tra cứu, báo và tạp chí thuộc nhóm không mượn về nhà. Có thể tra cứu danh mục; không tự tạo luồng cho mượn tại chỗ vì chưa nằm trong phạm vi đã xác nhận.

## 3. Phiếu và cho mượn

- Bạn đọc lập phiếu BM.01 hoặc CBTV ghi nhận tại quầy cho bạn đọc thật. Phiếu có nhiều đầu tài liệu; không ép một hạn trả chung cho mọi bản.
- CBTV tiếp nhận, tìm/xác nhận bản trong kho. Chỉ giao sau khi hoàn tất điều kiện thẻ, nhóm, bản sẵn sàng, hạn mức và kiểm nhận.
- Approved không phải khoản mượn thực tế, không giữ kho; đặt trước là luồng riêng.
- Giao thành công mới tạo khoản mượn thực tế, ngày giao/hạn và người xử lý. Một bản vật lý không được nằm trong hai khoản mượn chưa kết thúc.
- Transaction nguyên tử: thiếu một bản/vi phạm hạn mức thì hoàn tác cả lần giao; chống xử lý lặp và chia phiếu vượt hạn mức.

## 4. Gia hạn

Chỉ CBTV xác nhận yêu cầu, không tự động gia hạn. Tất cả điều kiện phải đúng ngay khi xử lý:
1. Khoản đang mượn có hạn trả và chưa quá hạn (ngày hiện tại Việt Nam không sau hạn trả).
2. Nhóm/loại cho phép, chưa hết số lần gia hạn.
3. Còn bản cùng đầu tài liệu ở trạng thái sẵn sàng trong kho.
4. Không có lượt đặt trước hợp lệ đối với đầu tài liệu.
5. CBTV kiểm tra thẻ/tài liệu và xác nhận.

Mỗi lần cộng chính xác 3 ngày vào hạn hiện tại, không tính từ ngày xử lý. Ví dụ 15/12 →18/12. Lưu hạn cũ, hạn mới, thời gian, CBTV, kết quả/lý do từ chối. Gia hạn/đặt trước/giao/trả chạy đồng thời phải được tuần tự hóa bằng khóa dữ liệu phù hợp; gia hạn không thay số lượng bản.

## 5. Trả, thu hồi, mất/hỏng và xếp giá

Bạn đọc trả tại quầy; CBTV ghi nhận bản tiếp nhận và kiểm tra thực tế. Hỗ trợ trả từng bản/phần, không tự hoàn tất cả phiếu khi còn bản chưa thu hồi.
- Bản trả bình thường sau hoàn tất kiểm tra/thu hồi: khoản mượn kết thúc, không tính hạn mức; bản ở trạng thái chờ xếp giá.
- Chỉ CBTV xác nhận đúng giá mới được đưa bản trở lại sẵn sàng, nếu không có đặt trước hoặc vấn đề khác. Có đặt trước thì chuyển chờ phục vụ đặt trước, không mở cho mọi người.
- Mất/hỏng: chuyển tình trạng tương ứng, mở hồ sơ xử lý; không tự tăng khả dụng, không tự hoàn tất trách nhiệm đang tồn tại chỉ để giảm hạn mức.
- Không tự tạo mức phạt hoặc công thức đền bù; xử lý vi phạm cần kết quả CBTV nhập có nhật ký. QT.05.TV.DV chỉ được viện dẫn trong PDF, chưa có chi tiết mức xử lý.
- Các lần thu hồi/xếp giá/đóng sự việc lặp phải bị chặn, không tăng khả dụng hai lần.

## 6. Đặt trước, quá hạn, thông báo, biểu mẫu

Đặt trước theo đầu tài liệu, luồng riêng có người yêu cầu/thời điểm/trạng thái, phục vụ theo thứ tự đăng ký; không cho nhiều người cùng nhận một bản. Không tự thêm thời hạn giữ chỗ hoặc phạt hủy. Bản xếp giá có đặt trước chờ được gắn với lượt đầu tiên đủ điều kiện; hủy/hoàn tất phải giải phóng nhất quán.

Quá hạn được tính theo khoản có due_date trước ngày nghiệp vụ Việt Nam và chưa kết thúc, không thay mất trạng thái mượn. Thông báo trong website cho chủ khoản; báo cáo đơn vị/lớp và bản in chỉ người có quyền. Không công khai danh sách PII.
BM.04 có mốc trả chậm nhất 3 ngày kể từ ngày thông báo; mốc thông báo không thay hạn gốc và không phải gia hạn. BM.05 cho nhập hạn phản hồi phù hợp khi phát hành.

Biểu mẫu in: BM.01 phiếu, BM.02 sổ, BM.03 nội quy, BM.04 danh sách quá hạn, BM.05 thông báo. Từ dữ liệu thật, có các trường đặc thù theo NGHIEP_VU.md; mục định dạng/nhận tài liệu dùng sách vật lý/tại quầy; trường phí chưa áp dụng, không tự tính. Chữ ký bản in để trống ký tay; xác nhận web ghi rõ người/thời điểm, không giả chữ ký.
Giấy tờ cá nhân không bắt buộc thu khi không phục vụ mượn vật lý; chỉ giữ trường trên mẫu nếu cần nhập tại quầy, không xuất công khai.

Lưu theo PDF: phiếu và thông báo 4 năm; sổ/nội quy/hướng dẫn lâu dài. Không tự tiêu hủy khi hết thời hạn lưu. Giờ phục vụ thứ2–thứ6 08:00–11:30 và13:30–16:30 là thông tin hiển thị, không tự cấm nộp phiếu online ngoài giờ.

## 7. Phạm vi đã chốt

Chỉ thư viện và tài liệu vật lý: bạn đọc/thẻ, đầu sách/bản, tra cứu, phiếu/tìm kho/cho mượn/trả, gia hạn, đặt trước, quá hạn, mất/hỏng, xếp giá, thông báo web, lịch sử, thống kê/báo cáo/biểu mẫu in.
Không cung cấp PDF/Word, tự gửi email, thu phí/thanh toán, tra cứu liên thư viện, nhận sách tặng hoặc tích hợp Koha.

**Không có chế độ legacy cho nghiệp vụ thiết bị, không chuyển thiết bị thành sách.** Loại bỏ khỏi code/API/UI/schema/seed/test/tài liệu hiện hành sau khi đối chiếu chức năng dùng chung. Backup ngoài website chỉ để phục hồi sự cố.

## 8. Xác nhận và thực hiện xóa dữ liệu

Người dùng đã trả lời “Xác nhận” sau danh sách cụ thể. Đã xóa đúng3 bảng/35 hàng, giữ tài khoản và thay bằng schema thư viện sau phục hồi kiểm chứng và test DBriêng. Xem LOAI_BO_THIET_BI.md và TIEN_DO.md. Không tiếp tục hỏi cổng này, không chạy lại việc xóa trên DBkhác. Thay đổi dữ liệu có nguy cơ mất dữ liệu ngoài tập đã duyệt vẫn cần xác nhận mới.
