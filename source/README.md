# University Records System

**Môn học:** Information Security | **Năm học:** 2026–2027

## 1. Giới thiệu

University Records System là ứng dụng web quản lý hồ sơ sinh viên, đăng ký học phần, điểm số và tài khoản người dùng. Dự án tập trung vào bảo mật dữ liệu học vụ thông qua xác thực, kiểm soát truy cập theo vai trò (RBAC), giới hạn phạm vi truy cập đối tượng và ghi nhật ký kiểm toán.

Ứng dụng sử dụng Node.js, Express, EJS và MySQL; giao diện được render tại server. Các quyết định cấp quyền được thực thi ở backend, không chỉ dựa trên việc ẩn chức năng trên giao diện.

| Vai trò | Chức năng chính |
|---|---|
| Student | Xem hồ sơ, học phần và điểm của mình; cập nhật email liên hệ. |
| Lecturer | Xem danh sách lớp và cập nhật điểm trong môn được phân công, theo điều kiện nghiệp vụ. |
| Registrar | Quản lý hồ sơ và đăng ký học phần; đọc điểm nhưng không sửa điểm. |
| Security Auditor | Đọc audit logs, chính sách truy cập và phân công vai trò. |
| System Administrator | Quản lý tài khoản và vai trò; không mặc nhiên có quyền học vụ hoặc sửa nhật ký. |

## 2. Cấu trúc thư mục

```text
Assignment_BMTT/
├── README.md
├── source/                    # Ứng dụng chính
│   ├── scripts/
│   │   └── provision-db.js    # Khởi tạo DB, dữ liệu mẫu và quyền DB
│   ├── src/
│   │   ├── config/            # env, kết nối MySQL, session
│   │   ├── controllers/       # Xử lý nghiệp vụ
│   │   ├── middleware/        # Xác thực, phân quyền, validation, lỗi
│   │   ├── routes/            # Định tuyến HTTP
│   │   ├── services/          # Access policy, audit, transaction
│   │   ├── views/             # Giao diện EJS
│   │   ├── public/            # CSS và tài nguyên tĩnh
│   │   ├── app.js             # Cấu hình Express
│   │   └── server.js          # Khởi chạy server
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── database/
│   ├── schema.sql             # Bảng, ràng buộc và trigger
│   └── seed-data.sql          # Dữ liệu minh họa
├── tests/
│   ├── access-policy.test.js
│   ├── env-config.test.js
│   └── security.test.js
├── evidence/                  # Minh chứng kiểm thử và minh chứng hoàn thành từng task riêng lẻ
├── contribution/              # Đóng góp thành viên
└── backend/                   # Thư mục bổ sung, không dùng để chạy bản source chính
```

**Lưu ý:** Mọi lệnh npm bên dưới được thực hiện trong `source/`, không phải `backend/` hay `source/src/`. Hai thư mục `database/` và `tests/` nằm cùng cấp với `source/`.

## 3. Yêu cầu môi trường

- Node.js 20 trở lên và npm.
- MySQL Server 8.0.22 trở lên (khuyến nghị MySQL 8.4 LTS). Phiên bản 8.0.22 trở lên hỗ trợ `FOR SHARE` chỉ với quyền SELECT, phù hợp với quyền giới hạn của ứng dụng.
- MySQL Server đang hoạt động tại `127.0.0.1:3306`.
- Tài khoản quản trị MySQL có mật khẩu và quyền tạo database, tài khoản, cấp quyền.
- Windows PowerShell; MySQL Workbench là công cụ tùy chọn để kiểm tra dữ liệu.

## 4. Cài đặt và khởi chạy

### Bước 1 — Cài dependencies

Mở PowerShell tại thư mục gốc dự án:

```powershell
cd source
node -v
npm -v
npm ci --include=dev
```

### Bước 2 — Cấu hình môi trường

Nếu chưa có `.env`, tạo từ mẫu:

```powershell
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Mở `.env`, thay các giá trị mẫu bằng mật khẩu riêng và chuỗi ngẫu nhiên vừa sinh:

```dotenv
NODE_ENV=development
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=university_records
DB_USER=urs_app
DB_PASSWORD=REPLACE_WITH_UNIQUE_PASSWORD
SESSION_SECRET=REPLACE_WITH_GENERATED_SECRET
DB_CONNECTION_LIMIT=10
SESSION_NAME=urs.sid
SESSION_MAX_AGE_MS=1800000
BCRYPT_ROUNDS=12
LOGIN_RATE_LIMIT_WINDOW_MS=900000
LOGIN_RATE_LIMIT_MAX=10
```

Mật khẩu DB cần ít nhất 16 ký tự để provisioning thành công. Session secret cần ít nhất 32 ký tự; lệnh trên tạo 64 ký tự hex. Không sử dụng lại giá trị bí mật có sẵn trong file mẫu và không đưa `.env` thật vào bài nộp.

### Bước 3 — Khởi tạo cơ sở dữ liệu

Với một MySQL cục bộ chưa có database `university_records` và tài khoản `urs_app@localhost`, chạy:

```powershell
$env:DB_ADMIN_USER = 'root'
$env:DB_ADMIN_PASSWORD = 'YOUR_MYSQL_ADMIN_PASSWORD'
npm run db:setup -- --demo
Remove-Item Env:DB_ADMIN_PASSWORD
Remove-Item Env:DB_ADMIN_USER
```

Thay `YOUR_MYSQL_ADMIN_PASSWORD` bằng mật khẩu quản trị thực tế. Script đọc `schema.sql`, `seed-data.sql`, tạo tài khoản ứng dụng và cấp quyền theo từng bảng. Không cần chạy hai file SQL thủ công trước bước này. Tài khoản root chỉ phục vụ khởi tạo, không dùng để chạy ứng dụng.

Nếu database hoặc tài khoản đã tồn tại, không chạy lại provisioning một cách tùy tiện. Sao lưu và kiểm tra cấu hình hiện có; nếu đã khởi tạo đúng thì chuyển sang bước 4. Script demo không tự xóa database cũ. Nếu script thất bại giữa chừng, DBA cần kiểm tra các đối tượng đã tạo trước khi thử lại.

### Bước 4 — Khởi chạy ứng dụng

```powershell
npm start
```

Mở trình duyệt tại <http://localhost:3000>. Dừng server bằng `Ctrl+C`.

## 5. Tài khoản minh họa

| Username | Vai trò |
|---|---|
| student01, student02 | Student |
| lecturer01, lecturer02 | Lecturer |
| registrar01 | Registrar |
| auditor01 | Security Auditor |
| admin01 | System Administrator |
| disabled01 | Tài khoản bị vô hiệu hóa (đăng nhập phải bị từ chối) |

Mật khẩu dữ liệu demo: `ChangeMe123!`. Chỉ sử dụng với dữ liệu mẫu, không sử dụng trong môi trường thực tế.

Đăng nhập lần lượt bằng các tài khoản để kiểm tra dashboard theo vai trò. Có thể cập nhật email liên hệ của Student, cập nhật điểm bằng Lecturer đúng phạm vi, kiểm tra thao tác trái quyền và xem audit logs bằng Auditor.

## 6. Kiểm thử bảo mật (Task 4)

### 6.1. Unit tests

```powershell
npm run test:unit
npm run test:list
```

Unit tests kiểm tra access policy và cấu hình môi trường. Lệnh `test:list` chỉ liệt kê file test, không thực thi test.

### 6.2. Integration tests

Dừng server demo. Mở một PowerShell mới tại `source/`. Sử dụng database riêng để không làm thay đổi dữ liệu demo:

```powershell
$env:NODE_ENV = 'test'
$env:DB_HOST = '127.0.0.1'
$env:DB_PORT = '3306'
$env:DB_NAME = 'university_records_test'
$env:DB_USER = 'urs_test_app'
$env:DB_PASSWORD = 'YOUR_UNIQUE_TEST_DB_PASSWORD'
$env:ALLOW_TEST_MUTATIONS = 'yes'
$env:DB_ADMIN_USER = 'root'
$env:DB_ADMIN_PASSWORD = 'YOUR_MYSQL_ADMIN_PASSWORD'
npm run db:setup -- --test --reset
Remove-Item Env:DB_ADMIN_PASSWORD
Remove-Item Env:DB_ADMIN_USER
```

Thay các mật khẩu mẫu bằng giá trị thực tế; mật khẩu test phải có ít nhất 16 ký tự. Cờ `--reset` xóa và tạo lại database test cùng tài khoản test cục bộ. Không sử dụng database học vụ thật cho kiểm thử.

Chỉ tiếp tục nếu provisioning thành công:

```powershell
npm run test:integration -- --verbose
```

Hoặc chạy toàn bộ unit và integration tests, đồng thời xuất minh chứng JSON:

```powershell
npm test -- --verbose --json --outputFile=../evidence/jest-results.json
```

Nên reset dữ liệu test trước mỗi lượt chạy đầy đủ vì một số test thay đổi dữ liệu và role. Kết thúc kiểm thử, đóng PowerShell test và mở terminal mới để chạy demo theo `.env`.

### 6.3. Đọc kết quả

- ALLOW: thao tác hợp lệ phải được cho phép.
- REJECT: thao tác trái quyền hoặc dữ liệu không hợp lệ phải bị từ chối.
- PASS: hành vi thực tế khớp với assertion; một request bị từ chối đúng chính sách vẫn là PASS.
- FAIL: hành vi thực tế không khớp với assertion. HTTP 500 không được xem là một lần từ chối hợp lệ.

Bộ kiểm thử bao gồm xác thực, phân quyền, IDOR, SQL injection, XSS, CSRF, audit logging và database least privilege. Kết quả thực tế được lưu trong `evidence/`; không suy diễn PASS nếu chưa chạy test.

## 7. Cơ chế bảo mật

| Cơ chế | Triển khai |
|---|---|
| Authentication | bcrypt, kiểm tra trạng thái tài khoản, giới hạn đăng nhập |
| Authorization | RBAC, default-deny, ownership, course assignment, role conflict |
| Session security | MySQL session store, HttpOnly, SameSite, Secure cookie trong production |
| Input security | Validation, parameterized queries, EJS output encoding, CSRF, Helmet |
| Audit logging | Ghi nhận sự kiện bảo mật; trigger ngăn sửa/xóa log |
| Database least privilege | Tài khoản riêng, GRANT theo bảng, không cấp quyền DDL cho runtime |

Kiểm tra quyền bằng MySQL Workbench với tài khoản quản trị:

```sql
SHOW GRANTS FOR 'urs_app'@'localhost';
SHOW GRANTS FOR 'urs_test_app'@'localhost';
```

Lệnh thứ hai chỉ áp dụng sau khi tạo môi trường test. Bảng `audit_logs` chỉ cấp SELECT và INSERT cho tài khoản ứng dụng; không cấp UPDATE hoặc DELETE.

## 8. Xử lý lỗi thường gặp

| Hiện tượng | Cách kiểm tra |
|---|---|
| Missing script | Đang đứng tại `source/`; kiểm tra `npm run`. |
| Jest not recognized | Chạy `npm ci --include=dev`. |
| Database unavailable | Kiểm tra MySQL service, host, port, tên DB, mật khẩu và quyền tài khoản. |
| Database already exists | Không xóa dữ liệu demo tùy tiện; kiểm tra database đã khởi tạo hay chưa. |
| Integration suite failed to run | Kiểm tra bốn biến bảo vệ: NODE_ENV, DB_NAME, DB_USER, ALLOW_TEST_MUTATIONS. |
| PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED | Kiểm tra cơ chế xác thực MySQL; ưu tiên TLS xác minh CA hoặc khóa RSA server đáng tin cậy. |
| SELECT with locking clause denied | Kiểm tra phiên bản MySQL và quyền; không cấp ALL PRIVILEGES để né lỗi. |

**Lưu ý kết nối MySQL:** Source hiện tại chỉ bật `allowPublicKeyRetrieval` cho development trên localhost. Script provisioning và môi trường test không bật tùy chọn này. Nếu MySQL yêu cầu full authentication bằng `caching_sha2_password`, có thể cần cấu hình TLS/khóa server đáng tin cậy trong script provisioning và `src/config/db.js` trước khi chạy. Không tắt xác minh chứng chỉ hoặc mở quyền root cho ứng dụng để khắc phục.

## 9. Phạm vi và giới hạn

Dự án phục vụ minh họa và kiểm thử bảo mật trên môi trường cục bộ. Chưa cấu hình TLS MySQL trong source hiện tại; triển khai thực tế cần HTTPS, TLS MySQL, quản lý bí mật và tài khoản riêng. Chưa có MFA. Các transaction đã được sử dụng ở một số thao tác nghiệp vụ nhạy cảm; không khẳng định mọi thao tác và audit đều atomic. DBA có đặc quyền cao vẫn có thể thay đổi trigger. Kết quả kiểm thử không đồng nghĩa với bảo mật tuyệt đối.
