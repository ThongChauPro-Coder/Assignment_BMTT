if (process.env.ALLOW_TEST_MUTATIONS !== 'yes' || !/^university_records_test$/.test(process.env.DB_NAME || '')) throw Error('Explicit disposable university_records_test database required');
process.env.LOGIN_RATE_LIMIT_MAX = "100";
const request = require('supertest'), app = require('../src/app'), db = require('../src/config/db'), bcrypt = require('bcrypt');
afterAll(async () => { await require('../src/config/session').store.close(); await db.end(); });
const pw = 'ChangeMe123!';
const token = r => { const m = r.text.match(/name="_csrf"\s+value="([^"]+)"/); if (!m) throw Error('Missing CSRF token'); return m[1] };
async function login(name, password = pw) { const a = request.agent(app); const p = await a.get('/login'); expect(p.status).toBe(200); const r = await a.post('/login').type('form').send({ _csrf: token(p), username: name, password }); return { a, r }; }
async function post(a, path, data = {}) { const p = await a.get('/dashboard'); expect(p.status).toBe(200); return a.post(path).type('form').send({ ...data, _csrf: token(p) }); }
async function rows(sql, args = []) { return (await db.execute(sql, args))[0] }
let s1, s2, c1, c2, adminTarget; const actors = {};
beforeAll(async () => { if (process.env.ALLOW_TEST_MUTATIONS !== 'yes') throw Error('Use disposable seeded database and ALLOW_TEST_MUTATIONS=yes'); s1 = (await rows('SELECT id FROM students WHERE student_number=?', ['S2026001']))[0].id; s2 = (await rows('SELECT id FROM students WHERE student_number=?', ['S2026002']))[0].id; c1 = (await rows('SELECT id FROM courses WHERE course_code=?', ['IS301']))[0].id; c2 = (await rows('SELECT id FROM courses WHERE course_code=?', ['DB202']))[0].id; adminTarget = (await rows('SELECT id FROM users WHERE username=?', ['student02']))[0].id; for (const n of ['student01', 'student02', 'lecturer01', 'registrar01', 'auditor01', 'admin01']) { const x = await login(n); expect(x.r.headers.location).toBe('/dashboard'); actors[n] = x.a; } });
beforeAll(async () => { await db.execute('DELETE FROM enrollments WHERE student_id=? AND course_id=?', [s2, c1]); await db.execute("DELETE ur FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? AND r.role_name='Lecturer'", [adminTarget]); });
const grade = async () => (await rows('SELECT grade FROM grades WHERE student_id=? AND course_id=?', [s1, c2]))[0].grade;
const event = async (e) => (await rows('SELECT COUNT(*) n FROM audit_logs WHERE event_type=?', [e]))[0].n;
test('T01 correct login', async () => expect((await login('student01')).r.headers.location).toBe('/dashboard'));
test('T02 wrong password generic', async () => { const x = await login('student01', 'wrong'); expect(x.r.headers.location).toBe('/login'); expect((await x.a.get('/login')).text).toContain('Invalid username or password.'); });
test('T03 disabled login', async () => expect((await login('disabled01')).r.headers.location).toBe('/login'));
test('T04 old session after logout', async () => { const x = await login('student01'); const p = await x.a.get('/dashboard'); const cookie = (p.headers['set-cookie'] || x.r.headers['set-cookie'])[0].split(';')[0]; expect((await post(x.a, '/logout')).status).toBe(302); expect((await request(app).get('/dashboard').set('Cookie', cookie)).headers.location).toBe('/login'); });
test('T05 password hashes', async () => { for (const u of await rows('SELECT password_hash FROM users')) expect(u.password_hash).toMatch(/^\$2[aby]\$/); expect(await bcrypt.compare(pw, (await rows('SELECT password_hash FROM users WHERE username=?', ['student01']))[0].password_hash)).toBe(true); });
test('T06 own grades', async () => expect((await actors.student01.get('/grades/my')).status).toBe(200));
test('T07 other record', async () => expect((await actors.student01.get('/grades/student/' + s2)).status).toBe(403));
test('T08 student grade mutation', async () => { const b = await grade(); expect((await post(actors.student01, '/grades', { studentId: s1, courseId: c2, grade: 99 })).status).toBe(403); expect(await grade()).toBe(b); });
test('T09 assigned roster', async () => { const r = await actors.lecturer01.get('/dashboard'); expect(r.status).toBe(200); expect(r.text).toContain('IS301'); expect(r.text).not.toContain('DB202'); });
test('T10 assigned grade saved and logged', async () => { const b = await event('GRADE_CREATED_OR_MODIFIED'); expect((await post(actors.lecturer01, '/grades', { studentId: s1, courseId: c1, grade: 91 })).status).toBe(302); expect((await rows('SELECT grade FROM grades WHERE student_id=? AND course_id=?', [s1, c1]))[0].grade).toBe(91); expect(await event('GRADE_CREATED_OR_MODIFIED')).toBeGreaterThan(b); });
test('T11 unassigned grade unchanged', async () => { const b = await grade(); expect((await post(actors.lecturer01, '/grades', { studentId: s1, courseId: c2, grade: 99 })).status).toBe(403); expect(await grade()).toBe(b); });
test('T12 registrar enrolls', async () => { expect((await post(actors.registrar01, '/registrar/enrollments', { studentId: s2, courseId: c1 })).status).toBe(302); expect((await rows('SELECT id FROM enrollments WHERE student_id=? AND course_id=?', [s2, c1])).length).toBe(1); });
test('T13 registrar cannot grade', async () => expect((await post(actors.registrar01, '/grades', { studentId: s1, courseId: c1, grade: 99 })).status).toBe(403));
test('T14 auditor reads logs', async () => expect((await actors.auditor01.get('/auditor/audit')).status).toBe(200));
test('T15 auditor cannot edit student', async () => expect((await post(actors.auditor01, '/registrar/students/' + s1, { studentNumber: 'X', department: 'X', email: 'x@example.com' })).status).toBe(403));
test('T16 admin assigns role logged', async () => { const b = await event('ROLE_ASSIGNED'); expect((await post(actors.admin01, '/admin/users/' + adminTarget + '/roles', { roleName: 'Lecturer' })).status).toBe(302); expect(await event('ROLE_ASSIGNED')).toBeGreaterThan(b); });
test('T17 admin grade denied', async () => expect((await actors.admin01.get('/grades/student/' + s1)).status).toBe(403));
test('T18 SQL injection login', async () => expect((await login("' OR 1=1 --")).r.headers.location).toBe('/login'));
test('T19 stored script encoded in dashboard', async () => { const payload = '<script>alert(1)</script>'; expect((await post(actors.registrar01, '/registrar/students/' + s2, { studentNumber: 'S2026002', department: payload, email: 'student02@university.test' })).status).toBe(302); const r = await actors.registrar01.get('/dashboard'); expect(r.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;'); expect(r.text).not.toContain(payload); });
test('T20 rejected action logged', async () => { const b = await event('REJECTED_GRADE_MODIFICATION'); await post(actors.student01, '/grades', { studentId: s1, courseId: c1, grade: 99 }); expect(await event('REJECTED_GRADE_MODIFICATION')).toBeGreaterThan(b); });
test('T21 invalid grade range', async () => expect((await post(actors.lecturer01, '/grades', { studentId: s1, courseId: c1, grade: 101 })).status).toBe(400));
test('T22 audit append only', async () => { await expect(db.execute('UPDATE audit_logs SET result=? WHERE id=(SELECT id FROM (SELECT MIN(id) id FROM audit_logs) x)', ['FAILURE'])).rejects.toMatchObject({ code: expect.stringMatching(/^(ER_TABLEACCESS_DENIED_ERROR|ER_SIGNAL_EXCEPTION)$/) }); });
test('T23 missing CSRF', async () => expect((await actors.student01.post('/profile/contact').send({ email: 'x@example.com' })).status).toBe(403));
test('T24 auditor policy read', async () => expect((await actors.auditor01.get('/auditor/policy')).status).toBe(200));
test('T25 admin self elevation denied', async () => { const id = (await rows('SELECT id FROM users WHERE username=?', ['admin01']))[0].id; expect((await post(actors.admin01, '/admin/users/' + id + '/roles', { roleName: 'Lecturer' })).status).toBe(403); });
test('T26 own contact persisted and dashboard refreshed', async () => { const email = 'new-contact@example.test'; const r = await post(actors.student01, '/profile/contact', { email }); expect(r.headers.location).toBe('/dashboard'); expect((await rows('SELECT contact_email FROM students WHERE id=?', [s1]))[0].contact_email).toBe(email); expect((await actors.student01.get('/dashboard')).text).toContain(email); });
test('T27 forbidden contact fields rejected', async () => { expect((await post(actors.student01, '/profile/contact', { email: 'x@example.test', student_number: 'FAKE' })).status).toBe(400); expect((await rows('SELECT student_number FROM students WHERE id=?', [s1]))[0].student_number).toBe('S2026001'); });
test('T28 invalid contact email', async () => expect((await post(actors.student01, '/profile/contact', { email: 'invalid' })).status).toBe(400));
test('T29 audit deletion blocked', async () => { await expect(db.execute('DELETE FROM audit_logs WHERE id=?', [1])).rejects.toMatchObject({ code: expect.stringMatching(/^(ER_TABLEACCESS_DENIED_ERROR|ER_SIGNAL_EXCEPTION)$/) }); });
test('T30 auditor can inspect actual role assignments', async () => { const r = await actors.auditor01.get('/auditor/roles'); expect(r.status).toBe(200); expect(r.body).toEqual(expect.arrayContaining([expect.objectContaining({ username: 'student01', roles: 'Student' })])); });
test('T31 auditor role cannot be combined with a lecturer account', async () => { const target = (await rows('SELECT id FROM users WHERE username=?', ['lecturer01']))[0].id; const before = await event('ROLE_ASSIGNMENT_DENIED'); expect((await post(actors.admin01, `/admin/users/${target}/roles`, { roleName: 'Security Auditor' })).status).toBe(409); expect((await rows('SELECT ur.user_id FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? AND r.role_name=?', [target, 'Security Auditor'])).length).toBe(0); expect(await event('ROLE_ASSIGNMENT_DENIED')).toBeGreaterThan(before); });
test('T32 Student+Lecturer keeps ownership limits without an assigned course', async () => { expect((await actors.student02.get('/grades/student/' + s2)).status).toBe(200); expect((await actors.student02.get('/grades/student/' + s1)).status).toBe(403); });
test('T33 legacy auditor role conflict is denied and session is invalidated', async () => { const userId = (await rows('SELECT id FROM users WHERE username=?', ['lecturer02']))[0].id; const roleId = (await rows('SELECT id FROM roles WHERE role_name=?', ['Security Auditor']))[0].id; await db.execute('INSERT INTO user_roles(user_id,role_id) VALUES(?,?)', [userId, roleId]); try { const x = await login('lecturer02'); expect(x.r.headers.location).toBe('/dashboard'); expect((await x.a.get('/dashboard')).status).toBe(403); expect((await x.a.get('/dashboard')).headers.location).toBe('/login'); } finally { await db.execute('DELETE FROM user_roles WHERE user_id=? AND role_id=?', [userId, roleId]); } });
afterAll(async () => { await db.end(); await require('../src/config/session').store?.close?.(); });

test('T34 restricted database identity', async () => {
    const [identity] = await rows('SELECT CURRENT_USER() AS account');
    expect(identity.account).toMatch(/^urs_test_app@/);
});
test('T35 database denies schema creation', async () => {
    await expect(db.execute('CREATE TABLE privilege_probe(id INT)')).rejects.toMatchObject({ code: 'ER_TABLEACCESS_DENIED_ERROR' });
});
test('T36 invalid grade request audited', async () => {
    const before = await event('REJECTED_GRADE_MODIFICATION');
    expect((await post(actors.lecturer01, '/grades', { studentId: s1, courseId: c1, grade: 101 })).status).toBe(400);
    expect(await event('REJECTED_GRADE_MODIFICATION')).toBeGreaterThan(before);
});
