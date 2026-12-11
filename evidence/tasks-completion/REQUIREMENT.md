# Yêu cầu bài tập: Design, Implement, and Audit Secure Access Control

## 1. Thông tin chung

- **Môn/chủ đề:** Kiểm soát truy cập, bảo mật phần mềm và bảo mật cơ sở dữ liệu.
- **Thời lượng:** 3 tuần.
- **Tổng điểm:** 10 điểm.
- **Bối cảnh:** Bảo vệ một hệ thống hồ sơ đại học chạy trên web (University Records System).
- **Mục tiêu:** Thiết kế và triển khai kiểm soát truy cập theo vai trò, bảo vệ dữ liệu/cơ sở dữ liệu, kiểm thử bảo mật và ghi lại các quyết định bảo mật.
- **Đánh giá:** Kết quả được đánh giá bằng một tập kiểm thử chức năng và bảo mật cố định.

## 2. Phạm vi hệ thống và dữ liệu

Hệ thống quản lý:

- Tài khoản người dùng.
- Hồ sơ sinh viên.
- Môn học.
- Đăng ký học phần.
- Điểm.
- Nhật ký kiểm toán bảo mật.

Một người dùng có thể có nhiều vai trò. Mặc định phải từ chối truy cập nếu thao tác không được cho phép rõ ràng.

## 3. Vai trò và quyền nghiệp vụ

| Vai trò | Quyền được phép | Giới hạn/bị cấm |
|---|---|---|
| **Sinh viên (Student)** | Xem hồ sơ, đăng ký học phần và điểm của chính mình; cập nhật thông tin liên hệ của chính mình. | Không được truy cập hồ sơ/điểm của sinh viên khác; không được sửa điểm. |
| **Giảng viên (Lecturer)** | Xem danh sách sinh viên đã đăng ký trong các môn được phân công; tạo và cập nhật điểm trong các môn được phân công. | Không được sửa điểm của môn không được phân công. |
| **Phòng đào tạo (Registrar)** | Tạo/cập nhật hồ sơ sinh viên; quản lý đăng ký học phần; xem điểm. | Không được sửa điểm. |
| **Kiểm toán bảo mật (Security Auditor)** | Đọc nhật ký kiểm toán và cấu hình kiểm soát truy cập. | Chỉ đọc; không được sửa dữ liệu học vụ. |
| **Quản trị viên hệ thống (System Administrator)** | Quản lý tài khoản người dùng và phân công/gỡ bỏ vai trò. | Không mặc nhiên được xem hoặc sửa dữ liệu học vụ/điểm; chỉ được làm nếu được cấp quyền riêng. |

## 4. Quy tắc bảo mật bắt buộc

### 4.1. Xác thực

- Đăng nhập bằng tên người dùng và mật khẩu.
- Không bao giờ lưu mật khẩu dạng văn bản thuần.
- Băm mật khẩu bằng thuật toán hiện đại, ví dụ Argon2, bcrypt hoặc PBKDF2.
- Thông báo lỗi đăng nhập không được tiết lộ tên người dùng có tồn tại hay không.
- Phiên đăng nhập phải mất hiệu lực sau khi đăng xuất.
- Từ chối đăng nhập đối với tài khoản bị vô hiệu hóa.

### 4.2. Phân quyền

- Kiểm tra phân quyền ở phía máy chủ; ẩn nút/giao diện không được tính là biện pháp phân quyền.
- Sinh viên chỉ được truy cập dữ liệu của chính mình.
- Giảng viên chỉ được sửa điểm trong môn được phân công.
- Phòng đào tạo được xem điểm nhưng không được sửa điểm.
- Kiểm toán viên chỉ có quyền đọc.
- Quản trị viên hệ thống không tự động có quyền truy cập hồ sơ học vụ.
- Yêu cầu trái quyền phải trả lỗi phù hợp và không làm thay đổi dữ liệu.

### 4.3. Cơ sở dữ liệu và bảo mật phần mềm

- Mọi truy vấn cơ sở dữ liệu phải dùng tham số hóa hoặc ORM an toàn.
- Xác thực dữ liệu đầu vào ở phía máy chủ.
- Mã hóa/encode an toàn nội dung đầu ra hiển thị trên trang web.
- Ghi lại các thao tác nhạy cảm vào nhật ký kiểm toán chỉ được bổ sung (append-only).
- Không commit bí mật hoặc mật khẩu cơ sở dữ liệu vào kho mã nguồn.
- Tài khoản cơ sở dữ liệu chỉ có các quyền tối thiểu cần thiết.
- Trang lỗi không được làm lộ stack trace, câu lệnh SQL, mật khẩu hoặc cấu hình cơ sở dữ liệu.

## 5. Công việc và sản phẩm bàn giao

### Task 1 — Mô hình đe dọa và yêu cầu bảo mật

Phải xác định:

- Tài sản quan trọng.
- Người dùng hệ thống và ranh giới tin cậy.
- Ít nhất **8 mối đe dọa** liên quan.
- Tác động có thể xảy ra của từng mối đe dọa.
- Biện pháp kiểm soát cho từng mối đe dọa.

Mô hình phải xem xét tối thiểu các khía cạnh:

- Chiếm đoạt tài khoản.
- Leo thang đặc quyền.
- IDOR (truy cập đối tượng trực tiếp không an toàn).
- SQL injection.
- Cross-site scripting (XSS).
- Sửa điểm trái phép.
- Can thiệp nhật ký kiểm toán.
- Rò rỉ thông tin xác thực hoặc hồ sơ nhạy cảm.

**Bàn giao:** Bảng mô hình đe dọa và một sơ đồ hệ thống/luồng dữ liệu.

### Task 2 — Chính sách kiểm soát truy cập

Tạo ma trận kiểm soát truy cập bao gồm:

- Vai trò.
- Tài nguyên.
- Thao tác được phép.
- Điều kiện hoặc giới hạn phạm vi.
- Thao tác bị cấm một cách rõ ràng.

Ma trận cần bao quát ít nhất hồ sơ sinh viên, đăng ký học phần, danh sách lớp, điểm, nhật ký, cấu hình phân quyền, tài khoản và gán vai trò. Ví dụ quyền quan trọng: sinh viên chỉ xem điểm của mình; giảng viên chỉ xem/sửa điểm trong môn được phân công; phòng đào tạo xem nhưng không sửa điểm; kiểm toán viên chỉ đọc; quản trị viên được gán vai trò nhưng không mặc nhiên xem điểm.

Phần giải thích phải trình bày:

- Chính sách mặc định từ chối (default deny).
- Đặc quyền tối thiểu (least privilege).
- Phân tách nhiệm vụ (separation of duties).
- Xung đột vai trò.
- Cách xử lý người dùng có nhiều vai trò.
- Cách kiểm tra quyền sở hữu đối tượng và việc phân công môn học.

**Bàn giao:** Ma trận hoàn chỉnh và phần giải thích tối đa **2 trang**.

### Task 3 — Triển khai an toàn

Triển khai trong ứng dụng khởi đầu được cung cấp hoặc công nghệ đã được giảng viên chấp thuận. Bắt buộc có:

- Xác thực.
- Băm mật khẩu.
- Quản lý phiên an toàn.
- Gán vai trò.
- Kiểm tra phân quyền phía máy chủ.
- Phân quyền theo từng bản ghi.
- Truy cập cơ sở dữ liệu có tham số.
- Kiểm tra dữ liệu đầu vào.
- Mã hóa đầu ra.
- Ghi nhật ký kiểm toán bảo mật.

#### Sự kiện bắt buộc ghi nhật ký

- Đăng nhập thành công.
- Đăng nhập thất bại.
- Đăng xuất.
- Tạo hoặc vô hiệu hóa người dùng.
- Gán hoặc gỡ bỏ vai trò.
- Tạo hoặc sửa điểm thành công.
- Từ chối yêu cầu sửa điểm.
- Từ chối truy cập hồ sơ của người dùng khác.

Mỗi mục nhật ký cần có:

- Thời điểm.
- Người thực hiện.
- Loại sự kiện.
- Tài nguyên mục tiêu.
- Kết quả.
- Chi tiết liên quan nhưng không nhạy cảm.

**Không bao giờ** ghi mật khẩu, mã phiên hoặc thông tin xác thực cơ sở dữ liệu vào nhật ký.

### Task 4 — Kiểm thử bảo mật

Phải cung cấp kiểm thử tự động hoặc có thể thực hiện lặp lại. Mỗi kiểm thử phải ghi:

- Mã kiểm thử.
- Điều kiện tiên quyết.
- Người dùng hoặc vai trò.
- Yêu cầu/thao tác.
- Kết quả mong đợi.
- Kết quả thực tế.
- Trạng thái đạt/trượt.
- Bằng chứng.

Yêu cầu tối thiểu **20 kiểm thử**:

- 5 kiểm thử xác thực.
- 10 kiểm thử phân quyền.
- 3 kiểm thử injection hoặc xác thực dữ liệu đầu vào.
- 2 kiểm thử nhật ký kiểm toán.

Các kiểm thử bắt buộc:

| ID | Kiểm thử | Kết quả mong đợi |
|---|---|---|
| T01 | Đăng nhập với tên người dùng và mật khẩu đúng | Đăng nhập thành công. |
| T02 | Mật khẩu sai | Đăng nhập thất bại với thông báo chung, không tiết lộ tài khoản có tồn tại. |
| T03 | Tài khoản bị vô hiệu hóa thử đăng nhập | Đăng nhập thất bại. |
| T04 | Dùng lại phiên sau khi đăng xuất | Yêu cầu bị từ chối. |
| T05 | Kiểm tra bảng người dùng | Không có mật khẩu dạng văn bản thuần. |
| T06 | Sinh viên xem điểm của mình | Được phép. |
| T07 | Sinh viên đổi mã hồ sơ sang sinh viên khác | Bị từ chối. |
| T08 | Sinh viên gửi trực tiếp yêu cầu sửa điểm | Bị từ chối. |
| T09 | Giảng viên xem danh sách lớp được phân công | Được phép. |
| T10 | Giảng viên sửa điểm trong môn được phân công | Được phép và được ghi nhật ký. |
| T11 | Giảng viên sửa điểm trong môn không được phân công | Bị từ chối và dữ liệu không đổi. |
| T12 | Phòng đào tạo tạo đăng ký học phần | Được phép. |
| T13 | Phòng đào tạo sửa điểm | Bị từ chối. |
| T14 | Kiểm toán viên đọc nhật ký | Được phép. |
| T15 | Kiểm toán viên sửa hồ sơ sinh viên | Bị từ chối. |
| T16 | Quản trị viên gán vai trò | Được phép và được ghi nhật ký. |
| T17 | Quản trị viên không có vai trò khác xem điểm | Bị từ chối. |
| T18 | Nhập chuỗi SQL injection vào đăng nhập hoặc tìm kiếm | Không truy cập trái phép, không có lỗi cơ sở dữ liệu bị lộ. |
| T19 | Lưu và hiển thị chuỗi script | Script không được thực thi. |
| T20 | Thao tác đặc quyền bị từ chối | Việc từ chối được ghi vào nhật ký kiểm toán. |

Nếu dùng 20 kiểm thử trên làm toàn bộ bộ kiểm thử thì phải bổ sung ít nhất **5 kiểm thử tự thiết kế**. Tổng tối thiểu khi đó là 25.

### Task 5 — Phân tích bảo mật và cải tiến

Thực hiện rà soát bảo mật cuối kỳ và nêu ít nhất **3 hạn chế còn tồn tại**. Với mỗi hạn chế, báo cáo:

- Mô tả.
- Khả năng xảy ra.
- Tác động.
- Mức rủi ro.
- Cải tiến được đề xuất.
- Cải tiến đã được triển khai hay chưa.

Các khía cạnh gợi ý: xác thực đa yếu tố (MFA), khóa tài khoản, đặt lại mật khẩu, mã hóa dữ liệu lưu trữ, tính toàn vẹn nhật ký, CSRF, triển khai an toàn, số lượng vai trò phình to, quyền truy cập khẩn cấp và bảo mật bản sao lưu.

## 6. Tổ chức nhóm

Mỗi thành viên nhận trách nhiệm chính cho một mảng:

| Thành viên | Trách nhiệm chính |
|---|---|
| Sinh viên A | Mô hình đe dọa và thiết kế kiểm soát truy cập. |
| Sinh viên B | Xác thực, phân quyền và triển khai. |
| Sinh viên C | Bảo mật cơ sở dữ liệu, kiểm thử và nhật ký kiểm toán. |

## 7. Tiêu chí hoàn thành tổng hợp

Chỉ coi bài làm đủ phạm vi khi có đầy đủ:

1. Mô hình đe dọa với ít nhất 8 mối đe dọa, tác động và biện pháp kiểm soát; kèm sơ đồ hệ thống/luồng dữ liệu.
2. Ma trận truy cập đầy đủ, giải thích chính sách và giới hạn tối đa 2 trang.
3. Ứng dụng thực thi các kiểm soát bảo mật bắt buộc và ghi đủ sự kiện kiểm toán.
4. Bộ kiểm thử đáp ứng phân loại/số lượng tối thiểu, gồm mọi kiểm thử bắt buộc và ít nhất 5 kiểm thử riêng nếu danh sách T01–T20 là toàn bộ bộ kiểm thử.
5. Báo cáo ít nhất 3 hạn chế còn lại với đánh giá rủi ro và đề xuất cải tiến.
6. Tài liệu không ghi lộ mật khẩu, mã phiên hay thông tin xác thực nhạy cảm.
