# Bản kê khai đóng góp cá nhân

**Sinh viên:** Vũ Bảo Khánh 
**Dự án:** Hệ thống quản lý hồ sơ đại học (University Records System)  
**Số giờ làm việc ước tính:** 5  giờ

## Công việc đã hoàn thành

- Đọc và đối chiếu yêu cầu cập nhật của dự án cùng các tiêu chí chấp nhận về kiểm soát truy cập.
- Triển khai và hoàn thiện phân quyền phía máy chủ, gồm giới hạn truy cập hồ sơ theo phạm vi và xử lý xung đột vai trò Security Auditor.
- Bổ sung chức năng cho Security Auditor xem danh sách phân công vai trò ở chế độ chỉ đọc.
- Sửa lỗi hiển thị dashboard của Registrar và cập nhật bcrypt hash của tài khoản demo để khớp với mật khẩu demo được tài liệu công bố.
- Bổ sung và cập nhật kiểm thử tự động. Kết quả gần nhất ghi nhận 40 kiểm thử đạt, gồm kiểm thử tích hợp và kiểm thử đơn vị.
- Hoàn thành rà soát bảo mật Task 5, ghi lại năm rủi ro còn tồn tại, khả năng xảy ra, tác động, biện pháp đề xuất và trạng thái triển khai.
- Bổ sung kiểm tra cấu hình production yêu cầu session secret dài ít nhất 32 ký tự, kèm kiểm thử cho ngưỡng 31 và 32 ký tự.
- Đã rà soát yêu cầu, phần triển khai kiểm soát truy cập, bộ kiểm thử và bằng chứng rà soát bảo mật. **Tất cả thành viên cần cùng rà soát toàn bộ bài nộp trước khi nộp chính thức.**

## Các commit trong repository

- `1bf9295` — `Fix: access control and tests`: cập nhật phân quyền, kiểm thử, dữ liệu mẫu, tài liệu và bằng chứng kiểm thử.
- `804d9b6` — `Initial commit`: thêm `REQUIREMENT.md`, `Task2_Access_Control.docx` và tham chiếu tới bản clone dự án.
- Các thay đổi Task 5 trong working tree hiện tại (báo cáo rà soát bảo mật, kiểm tra session secret, kiểm thử và cập nhật tài liệu) **chưa được commit tại thời điểm soạn bản kê khai này**. Hãy kiểm tra lịch sử Git cuối cùng trước khi nộp.

## Các quyết định kỹ thuật

- Thực hiện kiểm tra phân quyền ở máy chủ; ẩn nút trên giao diện không được xem là biện pháp kiểm soát truy cập.
- Xét quyền của Student dựa trên quyền sở hữu hồ sơ; xét quyền của Lecturer dựa trên môn học được phân công.
- Yêu cầu tài khoản Security Auditor tách biệt với các vai trò khác; từ chối truy cập đối với tài khoản cũ có tổ hợp vai trò xung đột.
- Chỉ cho phép mật khẩu database rỗng ngoài production; trong production bắt buộc mật khẩu database không rỗng và session secret tối thiểu 32 ký tự.
- Chỉ chạy kiểm thử tích hợp trên database dùng riêng `university_records_test`. Lần chạy dùng MariaDB cục bộ và tài khoản quản trị database, nên chưa xác minh quyền tối thiểu của tài khoản ứng dụng hay hành vi riêng của MySQL 8.

## Các vấn đề đã xử lý

- Sửa cấu hình Jest để tìm được các bài kiểm thử nằm ngoài thư mục `source`.
- Phát hiện bcrypt hash ban đầu không khớp mật khẩu demo trong tài liệu; tạo và xác minh lại hash trong dữ liệu mẫu.
- Sửa lỗi dashboard Registrar do truy cập hồ sơ sinh viên không tồn tại đối với vai trò này.
- Điều chỉnh khâu chuẩn bị dữ liệu kiểm thử để trạng thái enrollment và role do test tạo ra có thể được thiết lập lại khi chạy lại trên database thử nghiệm.
- Ghi rõ các rủi ro còn tồn tại thay vì tuyên bố các kiểm soát production chưa xác minh là đã hoàn tất.

## Đóng góp của các thành viên khác

Theo lịch sử Git hiện có, **Chau Huynh Thong** là tác giả của:

- `0a76e0e` — `Feat: Create project structure`: khung ứng dụng, cấu hình, route, controller, giao diện và các file package.
- `cdbc457` — `Feat: Add project folders`: schema và dữ liệu mẫu database, bộ kiểm thử bảo mật ban đầu, README và các file evidence.

Lịch sử hiện có chưa đủ để xác định đóng góp hoặc số giờ của các thành viên khác. Hãy bổ sung phần việc đã được xác nhận và đối chiếu nội dung này với các thành viên trước khi nộp. Trách nhiệm chính không đồng nghĩa với đóng góp độc quyền; tất cả thành viên cần rà soát toàn bộ bài nộp cuối cùng.
