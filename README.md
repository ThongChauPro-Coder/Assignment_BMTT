# University Records System — secure implementation
Node.js 20+, Express, EJS, MySQL 8.0.16+. Run commands from this directory. Do not use a real academic database for the demo or tests.

## Setup (PowerShell)
1. `npm ci`
2. `Copy-Item .env.example .env` and set DB_PASSWORD to a unique 16+ character password, SESSION_SECRET to a random 32+ character secret (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Keep DB_USER=urs_app.
3. Temporarily set `$env:DB_ADMIN_PASSWORD = 'YOUR_MYSQL_ADMIN_PASSWORD'` (do not put it in the submitted source). Run `npm run db:setup -- --demo`. Then `Remove-Item Env:DB_ADMIN_PASSWORD`.
4. `npm start`; open http://localhost:3000. Demo accounts: student01, student02, lecturer01, lecturer02, registrar01, auditor01, admin01; password ChangeMe123! (demo only). disabled01 must be rejected.

Provisioning requires a fresh database and a new urs_app@localhost account. If an old database exists, back it up and have the DBA rename/export or remove it deliberately before setup. Never drop production data. If an old account exists, have the DBA inspect and remove it or configure the exact table grants in scripts/provision-db.js. MySQL account host matching may need adjustment on remote deployments. Do not grant global/schema-wide privileges. The runtime account cannot create tables or modify audit logs. For production use HTTPS and independently provision real accounts, not demo seed data.

## Tests (separate disposable database)
`npm run test:unit` runs the pure policy/config tests.
For integration, stop the demo server. In a new PowerShell session, set:
```powershell
$env:DB_NAME='university_records_test'
$env:DB_USER='urs_test_app'
$env:DB_PASSWORD='YOUR_UNIQUE_TEST_DB_PASSWORD'
$env:DB_ADMIN_PASSWORD='YOUR_MYSQL_ADMIN_PASSWORD'
$env:NODE_ENV='test'
$env:ALLOW_TEST_MUTATIONS='yes'
npm run db:setup -- --test --reset
Remove-Item Env:DB_ADMIN_PASSWORD
npm test -- --json --outputFile=evidence/jest-results.json
```
Reset the disposable fixture before every full run; some original tests intentionally change records and roles. Never point these tests at the demo/production database. The reset flag only drops the fixed test database and its local test account. The test suite expects the restricted account. Inspect each actual assertion result, not just HTTP status. T22/T29 accept only privilege denial or the append-only trigger error. T34/T35 check database identity and DDL denial. Evidence is not a claimed runtime pass until the suite is actually run.

## Security decisions
Existing role rules, dashboards and URLs retained. Sensitive data mutations and audit inserts share a transaction; grade writes lock course and enrollment rows. Composite grade/enrollment FK and restrictive audit actor FK apply on fresh schema. Login validation/rate-limit denials and invalid grade requests are logged. Session idle timeout plus eight-hour absolute limit. Auditor remains exclusive; Registrar+Lecturer cannot modify grades. Runtime DB permissions are table-specific. Existing limitations: role changes concurrent with in-flight requests are not globally serialized; login/logout session store and audit log are not one atomic transaction; audit storage is not immutable against a DBA; MFA and distributed rate limiting are not implemented. csurf is retained from the original dependency set and is archived upstream; migrate to a maintained CSRF solution after compatibility testing.
