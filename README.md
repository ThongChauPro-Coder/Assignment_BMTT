# University Records — revised demo

Node.js 20+, MySQL 8, npm. Fresh demo database only; back up old data first. Do not run seed on an existing populated database. SQL seed contains synthetic users and bcrypt hashes; shared demo password ChangeMe123! is public and must never be used in production.

1. Run database/schema.sql then database/seed-data.sql in MySQL Workbench as DBA.
2. Create a dedicated runtime account with a unique password (host must match connection). Execute the grants below as DBA, adjusting host if needed. No separate privileges file is required.
3. Copy .env.example to .env, fill DB_PASSWORD and a random SESSION_SECRET (node -e "console.log(require('crypto').randomBytes(32).toString('hex'))").
4. npm ci; npm start; open http://localhost:3000/login.
5. Demo usernames: student01, student02, student03, disabled01, lecturer01, lecturer02, registrar01, auditor01, admin01, candidate01 (no profile yet).

## Least privilege (DBA setup)
```sql
GRANT SELECT, INSERT, UPDATE ON university_records.users TO 'urs_app'@'localhost';
GRANT SELECT ON university_records.roles TO 'urs_app'@'localhost';
GRANT SELECT, INSERT, DELETE ON university_records.user_roles TO 'urs_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON university_records.students TO 'urs_app'@'localhost';
GRANT SELECT ON university_records.courses TO 'urs_app'@'localhost';
GRANT SELECT, INSERT, DELETE ON university_records.enrollments TO 'urs_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON university_records.grades TO 'urs_app'@'localhost';
GRANT SELECT, INSERT ON university_records.audit_logs TO 'urs_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON university_records.sessions TO 'urs_app'@'localhost';
```

## Repeatable tests
Create a fresh disposable database named university_records_test by replacing university_records with university_records_test in both SQL files and grants before executing. Set DB_NAME=university_records_test and ALLOW_TEST_MUTATIONS=yes in the shell; set LOGIN_RATE_LIMIT_MAX=100 for the suite only. From source/, run npm test -- --json --outputFile=../evidence/jest-results.json. Recreate the disposable database before each run. Never run on real data. The Jest script discovers the integration tests under ../tests; the test database must be running to execute them. Latest validation passed all 40 tests; see evidence/jest-results.json. This run used local MariaDB 10.4.32, so MySQL 8-specific behavior and least-privilege runtime-account permissions remain unverified. Browser XSS execution and deployment TLS remain unverified. See [Task 5 security review](Task5_Security_Review.md) for the risk register and proposed remediations.

## Known limitations
Audit writes and some business mutations are not atomic; privileged DBA can alter triggers; no MFA; backup encryption and production TLS are not verified. Registrar/Lecturer grade writes are denied. Security Auditor role combinations are now rejected at assignment and legacy conflicting accounts are denied access; review other mixed-role behavior against Task 2 before submission.
