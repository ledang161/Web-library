# Biên bản loại bỏ nghiệp vụ thiết bị

Trạng thái: **đã được chủ dự án xác nhận và thực hiện ngày 12/12/2026**. Đây là hồ sơ thay đổi, không phải chức năng vận hành và không phải yêu cầu thực hiện lại thao tác xóa.

## Phạm vi đã thực hiện

Đã bỏ đúng ba bảng phục vụ nghiệp vụ cũ, theo thứ tự phụ thuộc:

| Bảng | Số hàng đã bỏ |
|---|---:|
| borrow_details | 16 |
| borrow_requests | 16 |
| equipment | 3 |
| Tổng | 35 |

Không chuyển dữ liệu thiết bị thành dữ liệu sách. Giữ các tài khoản và mật khẩu; chuyển vai trò student thành reader mà không tự cấp quyền cán bộ. Giữ bảng phiên đăng nhập; phiên sau đó vẫn hết hạn hoặc đăng xuất theo cơ chế ứng dụng.

## Sao lưu và xác nhận

Trước khi xóa đã lập inventory cụ thể, được người dùng xác nhận riêng, sao lưu đầy đủ và phục hồi thử trên database riêng; đối chiếu cấu trúc và hash dữ liệu trước khi áp dụng. Biên bản chi tiết, inventory và SQL thực tế được giữ riêng ngoài Git trong kho .uniborrow-backups của chủ dự án. Không công bố hàng dữ liệu vận hành, thông tin bạn đọc, mật khẩu hoặc phiên trong repository.

Migration chỉ chấp nhận xóa dữ liệu cũ khi được cung cấp inventory đã phê duyệt và dữ liệu thực tế còn khớp toàn bộ inventory. Lệnh migration thông thường từ chối tự xóa. Việc xác nhận trước đây chỉ áp dụng đúng database và tập dữ liệu đã duyệt, không áp dụng lên máy khác hoặc dữ liệu phát sinh mới.

## Kết quả hệ thống mới

- Database vận hành có 16 bảng thư viện, không còn ba bảng cũ.
- Frontend, API, danh mục, lịch sử và thống kê chỉ phục vụ tài liệu thư viện.
- Các API thiết bị cũ không còn hoạt động. Chỉ còn tên cũ trong migration có kiểm soát, kiểm thử chuyển đổi/kiểm thử âm và biên bản này.
- Không có chức năng xem hoặc phục hồi lịch sử thiết bị trên website mới.
- Chạy lặp migration thư viện không tạo lại bảng hoặc seed thiết bị.

Đối chiếu chính sách ở BUSINESS_RULES.md, tiến độ ở TIEN_DO.md và kết quả kiểm thử ở verification.md. **Không chạy lại tác vụ xóa đã hoàn thành trên database khác.**
