# Task 5 — Rà soát bảo mật và cải tiến

## Phạm vi và phương pháp

Rà soát mã nguồn xác thực, phiên, phân quyền, ghi audit và cấu hình triển khai; đối chiếu với bộ kiểm thử tự động. Đánh giá rủi ro định tính theo khả năng xảy ra và tác động (Thấp/Trung bình/Cao). Đây không phải kiểm thử xâm nhập hay xác nhận cấu hình production.

## Cải tiến đã thực hiện

Production hiện từ chối `SESSION_SECRET` ngắn hơn 32 ký tự. Kiểm thử ranh giới xác nhận 31 ký tự bị từ chối và 32 ký tự được chấp nhận. Đây là kiểm tra độ dài, không thay thế việc sinh secret ngẫu nhiên có entropy cao. Nên dùng ít nhất 32 byte ngẫu nhiên (ví dụ 64 ký tự hex).

## Các hạn chế còn tồn tại

### R1 — Chống dò mật khẩu và xác thực đa yếu tố

- **Mô tả:** Đăng nhập chỉ yêu cầu tên người dùng/mật khẩu. Route đăng nhập có giới hạn theo IP (mặc định 10 lần/15 phút), nhưng chưa có MFA hay bộ đếm/thời gian khóa bền vững theo tài khoản.
- **Khả năng:** Trung bình — giới hạn theo IP giảm dò thử đơn giản nhưng không bao phủ đầy đủ các nguồn IP khác nhau hoặc việc khởi động lại ứng dụng.
- **Tác động:** Cao — tài khoản quản trị hoặc kiểm toán bị chiếm có thể dẫn tới lộ hoặc thay đổi dữ liệu.
- **Mức rủi ro:** Cao.
- **Cải tiến đề xuất:** Bắt buộc MFA cho tài khoản đặc quyền; dùng rate-limit store dùng chung/bền vững, backoff theo tài khoản và IP, cảnh báo đăng nhập bất thường.
- **Trạng thái:** Một phần — giới hạn theo IP và thông báo lỗi chung đã có; MFA và throttling bền vững chưa triển khai.

### R2 — Thay đổi dữ liệu và sự kiện audit chưa nguyên tử

- **Mô tả:** Một số luồng cập nhật dữ liệu trước rồi mới ghi audit. Ví dụ, lưu điểm trong `grades.js`; gán role commit transaction trong `users.js` rồi mới gọi hàm ghi audit. Nếu ghi audit lỗi sau khi dữ liệu đã commit, thay đổi có thể tồn tại mà thiếu sự kiện tương ứng.
- **Khả năng:** Thấp — cần lỗi xảy ra đúng thời điểm ghi audit.
- **Tác động:** Cao — làm giảm khả năng phát hiện và điều tra thay đổi trái phép.
- **Mức rủi ro:** Trung bình.
- **Cải tiến đề xuất:** Ghi thay đổi và sự kiện audit vào cùng transaction bằng transactional outbox; chuyển sự kiện sang hệ thống log độc lập sau commit.
- **Trạng thái:** Chưa triển khai.

### R3 — Audit chưa chống được quản trị viên cơ sở dữ liệu đặc quyền

- **Mô tả:** Trigger chặn `UPDATE`/`DELETE` thông thường trên `audit_logs`, nhưng quản trị viên có quyền DDL có thể thay đổi trigger hoặc cấu trúc bảng. Chưa có bản sao log bất biến bên ngoài cơ sở dữ liệu.
- **Khả năng:** Trung bình — phụ thuộc vào việc tài khoản DBA bị lạm dụng hoặc chiếm quyền.
- **Tác động:** Cao — có thể che giấu hành động nhạy cảm và làm sai lệch bằng chứng.
- **Mức rủi ro:** Cao.
- **Cải tiến đề xuất:** Đẩy log tới kho append-only/WORM độc lập; tách quyền DBA khỏi quyền kiểm toán; giám sát thay đổi DDL và kiểm tra định kỳ tính toàn vẹn.
- **Trạng thái:** Một phần — trigger và quyền hạn chế được mô tả trong schema/README; log bất biến ngoài DB chưa có. Quyền của tài khoản runtime chưa được xác minh vì lần integration test dùng tài khoản DB quản trị cục bộ.

### R4 — Mã hóa dữ liệu lưu trữ và bản sao lưu chưa được xác minh

- **Mô tả:** Repository không thể hiện cấu hình mã hóa ổ đĩa/tablespace hoặc quy trình mã hóa bản sao lưu. Không thể kết luận cấu hình của máy chủ DB bên ngoài chỉ từ mã nguồn.
- **Khả năng:** Trung bình — phụ thuộc vào việc thiết bị hoặc bản sao lưu bị truy cập trái phép.
- **Tác động:** Cao — dữ liệu hồ sơ và điểm có thể bị lộ.
- **Mức rủi ro:** Cao.
- **Cải tiến đề xuất:** Bật mã hóa at-rest và mã hóa backup; quản lý/luân chuyển khóa riêng; giới hạn quyền truy cập backup và diễn tập khôi phục.
- **Trạng thái:** Chưa được chứng minh hoặc xác minh trong môi trường triển khai.

### R5 — TLS và cấu hình production chưa được kiểm chứng

- **Mô tả:** Ứng dụng mở HTTP listener; cookie chỉ đặt `secure` khi `NODE_ENV=production`. Repository không bao gồm cấu hình TLS termination cho production.
- **Khả năng:** Trung bình nếu dịch vụ được đưa lên mạng mà thiếu reverse proxy TLS đúng cấu hình.
- **Tác động:** Cao — thông tin đăng nhập hoặc phiên có thể bị nghe lén trên kết nối không mã hóa.
- **Mức rủi ro:** Cao.
- **Cải tiến đề xuất:** Bắt buộc HTTPS tại reverse proxy, chuyển hướng HTTP sang HTTPS, bật HSTS sau khi xác nhận cấu hình; cấu hình `trust proxy` chỉ cho proxy tin cậy và kiểm thử cookie production.
- **Trạng thái:** Một phần — cờ `secure` của cookie đã bật theo production; TLS/HSTS tại môi trường triển khai chưa được xác minh.

## Giới hạn kiểm chứng

Toàn bộ 40 kiểm thử hiện có đạt trên database thử nghiệm MariaDB 10.4.32. Lần chạy dùng tài khoản DB quản trị cục bộ; do đó không xác nhận được quyền least-privilege của tài khoản ứng dụng hay hành vi riêng của MySQL 8. Không có môi trường production, TLS hoặc backup để kiểm chứng các kiểm soát tương ứng. Không sử dụng dữ liệu production.
