require('dotenv').config();
if (process.env.NODE_ENV !== 'test' ||
    process.env.ALLOW_TEST_MUTATIONS !== 'yes' ||
    process.env.DB_NAME !== 'university_records_test' ||
    process.env.DB_USER !== 'urs_test_app') {
    throw new Error('Use NODE_ENV=test, university_records_test, urs_test_app and ALLOW_TEST_MUTATIONS=yes.');
}
process.env.LOGIN_RATE_LIMIT_MAX = '100';
const request = require('supertest');
const bcrypt = require('bcrypt');
const db = require('../source/src/config/db');
let app, session;
jest.setTimeout(30000);
const pw = 'ChangeMe123!';
const actors = {};
let s1, s2, c1, c2, adminTarget, lecturerRole;
async function rows(sql, args = []) { return (await db.execute(sql, args))[0]; }
async function one(sql, args = []) {
    const result = await rows(sql, args);
    if (result.length !== 1) throw new Error(`Expected one fixture: ${sql} (${args.join(', ')})`);
    return result[0];
}
function token(r) {
    const m = r.text.match(/name="_csrf"\s+value="([^"]+)"/);
    if (!m) throw new Error('Missing CSRF token');
    return m[1];
}
async function login(name, password = pw) {
    const a = request.agent(app);
    const p = await a.get('/login');
    expect(p.status).toBe(200);
    const r = await a.post('/login').type('form').send({ _csrf: token(p), username: name, password });
    return { a, r };
}
async function post(a, path, data = {}) {
    const p = await a.get('/dashboard');
    expect(p.status).toBe(200);
    return a.post(path).type('form').send({ ...data, _csrf: token(p) });
}
const grade = async (course = c2) => (await one('SELECT grade FROM grades WHERE student_id=? AND course_id=?', [s1, course])).grade;
const event = async e => Number((await one('SELECT COUNT(*) n FROM audit_logs WHERE event_type=?', [e])).n);
const profile = id => one('SELECT student_number,department,contact_email FROM students WHERE id=?', [id]);
const roleCount = async (id, name) => Number((await one('SELECT COUNT(*) n FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? AND r.role_name=?', [id, name])).n);
beforeAll(async () => {
    const identity = await one('SELECT CURRENT_USER() AS account, DATABASE() AS db');
    expect(identity.account).toMatch(/^urs_test_app@/);
    expect(identity.db).toBe('university_records_test');
    app = require('../source/src/app');
    session = require('../source/src/config/session');
    s1 = (await one('SELECT id FROM students WHERE student_number=?', ['S2026001'])).id;
    s2 = (await one('SELECT id FROM students WHERE student_number=?', ['S2026002'])).id;
    c1 = (await one('SELECT id FROM courses WHERE course_code=?', ['IS301'])).id;
    c2 = (await one('SELECT id FROM courses WHERE course_code=?', ['DB202'])).id;
    adminTarget = (await one('SELECT id FROM users WHERE username=?', ['student02'])).id;
    lecturerRole = (await one('SELECT id FROM roles WHERE role_name=?', ['Lecturer'])).id;
    for (const n of ['student01', 'student02', 'lecturer01', 'registrar01', 'auditor01', 'admin01']) {
        const x = await login(n);
        expect(x.r.status).toBe(302);
        expect(x.r.headers.location).toBe('/dashboard');
        actors[n] = x.a;
    }
});
afterAll(async () => {
    try { if (session) await session.store.close(); }
    finally { await db.end(); }
});


test('T01 correct login', async () => expect((await login('student01')).r.headers.location).toBe('/dashboard'));

test('T02 wrong password generic', async () => { const x = await login('student01', 'wrong'); expect(x.r.headers.location).toBe('/login'); expect((await x.a.get('/login')).text).toContain('Invalid username or password.'); });

test('T03 disabled login', async () => expect((await login('disabled01')).r.headers.location).toBe('/login'));

test('T04 old session after logout', async () => { const x = await login('student01'); const p = await x.a.get('/dashboard'); const cookie = (p.headers['set-cookie'] || x.r.headers['set-cookie'])[0].split(';')[0]; expect((await post(x.a, '/logout')).status).toBe(302); expect((await request(app).get('/dashboard').set('Cookie', cookie)).headers.location).toBe('/login'); });

test('T05 password hashes', async () => { for (const u of await rows('SELECT password_hash FROM users')) expect(u.password_hash).toMatch(/^\$2[aby]\$/); expect(await bcrypt.compare(pw, (await rows('SELECT password_hash FROM users WHERE username=?', ['student01']))[0].password_hash)).toBe(true); });

test('T06 own grades', async () => expect((await actors.student01.get('/grades/my')).status).toBe(200));

test('T07 other record', async () => expect((await actors.student01.get('/grades/student/' + s2)).status).toBe(403));

test('T08 student grade mutation', async () => { const b = await grade(); expect((await post(actors.student01, '/grades', { studentId: s1, courseId: c2, grade: 99 })).status).toBe(403); expect(await grade()).toBe(b); });

test('T09 assigned roster', async () => { const r = await actors.lecturer01.get('/dashboard'); expect(r.status).toBe(200); expect(r.text).toContain('IS301'); expect(r.text).not.toContain('DB202'); });

test('T10 assigned grade saved and logged', async () => {
    const old = await one('SELECT grade,updated_by FROM grades WHERE student_id=? AND course_id=?', [s1, c1]);
    try {
        const b = await event('GRADE_CREATED_OR_MODIFIED');
        const r = await post(actors.lecturer01, '/grades', { studentId: s1, courseId: c1, grade: 91 });
        expect(r.status).toBe(302); expect(r.headers.location).toBe('/dashboard');
        expect(await grade(c1)).toBe(91);
        expect(await event('GRADE_CREATED_OR_MODIFIED')).toBeGreaterThan(b);
    } finally { await db.execute('UPDATE grades SET grade=?,updated_by=? WHERE student_id=? AND course_id=?', [old.grade, old.updated_by, s1, c1]); }
});

test('T11 unassigned grade unchanged', async () => { const b = await grade(); expect((await post(actors.lecturer01, '/grades', { studentId: s1, courseId: c2, grade: 99 })).status).toBe(403); expect(await grade()).toBe(b); });

test('T12 registrar enrolls', async () => {
    expect(await rows('SELECT id FROM enrollments WHERE student_id=? AND course_id=?', [s2, c1])).toHaveLength(0);
    try {
        const r = await post(actors.registrar01, '/registrar/enrollments', { studentId: s2, courseId: c1 });
        expect(r.status).toBe(302); expect(r.headers.location).toBe('/dashboard');
        expect(await rows('SELECT id FROM enrollments WHERE student_id=? AND course_id=?', [s2, c1])).toHaveLength(1);
    } finally { await db.execute('DELETE FROM enrollments WHERE student_id=? AND course_id=?', [s2, c1]); }
});

test('T13 registrar cannot grade', async () => { const b = await grade(c1); expect((await post(actors.registrar01, '/grades', { studentId: s1, courseId: c1, grade: 99 })).status).toBe(403); expect(await grade(c1)).toBe(b); });

test('T14 auditor reads logs', async () => expect((await actors.auditor01.get('/auditor/audit')).status).toBe(200));

test('T15 auditor cannot edit student', async () => { const b = await profile(s1); expect((await post(actors.auditor01, '/registrar/students/' + s1, { studentNumber: 'X', department: 'X', email: 'x@example.com' })).status).toBe(403); expect(await profile(s1)).toEqual(b); });

test('T16 admin assigns role logged', async () => {
    expect(await roleCount(adminTarget, 'Lecturer')).toBe(0);
    try {
        const b = await event('ROLE_ASSIGNED');
        const r = await post(actors.admin01, `/admin/users/${adminTarget}/roles`, { roleName: 'Lecturer' });
        expect(r.status).toBe(302); expect(await roleCount(adminTarget, 'Lecturer')).toBe(1);
        expect(await event('ROLE_ASSIGNED')).toBeGreaterThan(b);
    } finally { await db.execute('DELETE FROM user_roles WHERE user_id=? AND role_id=?', [adminTarget, lecturerRole]); }
});

test('T17 admin grade denied', async () => expect((await actors.admin01.get('/grades/student/' + s1)).status).toBe(403));

test('T18 SQL injection login', async () => expect((await login("' OR 1=1 --")).r.headers.location).toBe('/login'));

test('T19 stored script encoded in dashboard', async () => {
    const old = await profile(s2), payload = '<script>alert(1)</script>';
    try {
        expect((await post(actors.registrar01, `/registrar/students/${s2}`, { studentNumber: old.student_number, department: payload, email: old.contact_email })).status).toBe(302);
        expect((await profile(s2)).department).toBe(payload);
        const r = await actors.registrar01.get('/dashboard'); expect(r.status).toBe(200);
        expect(r.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;'); expect(r.text).not.toContain(payload);
    } finally { await db.execute('UPDATE students SET department=? WHERE id=?', [old.department, s2]); }
});

test('T20 rejected action logged', async () => { const b = await event('REJECTED_GRADE_MODIFICATION'), old = await grade(c1); expect((await post(actors.student01, '/grades', { studentId: s1, courseId: c1, grade: 99 })).status).toBe(403); expect(await grade(c1)).toBe(old); expect(await event('REJECTED_GRADE_MODIFICATION')).toBeGreaterThan(b); });

test('T21 invalid grade range', async () => { const old = await grade(c1); expect((await post(actors.lecturer01, '/grades', { studentId: s1, courseId: c1, grade: 101 })).status).toBe(400); expect(await grade(c1)).toEqual(old); });

test('T22 audit append only', async () => { await expect(db.execute('UPDATE audit_logs SET result=? WHERE id=(SELECT id FROM (SELECT MIN(id) id FROM audit_logs) x)', ['FAILURE'])).rejects.toMatchObject({ code: expect.stringMatching(/^(ER_TABLEACCESS_DENIED_ERROR|ER_SIGNAL_EXCEPTION)$/) }); });

test('T23 missing CSRF', async () => { const old = await profile(s1); expect((await actors.student01.post('/profile/contact').send({ email: 'x@example.com' })).status).toBe(403); expect(await profile(s1)).toEqual(old); });

test('T24 auditor policy read', async () => expect((await actors.auditor01.get('/auditor/policy')).status).toBe(200));

test('T25 admin self elevation denied', async () => { const id = (await rows('SELECT id FROM users WHERE username=?', ['admin01']))[0].id; expect((await post(actors.admin01, '/admin/users/' + id + '/roles', { roleName: 'Lecturer' })).status).toBe(403); });

test('T26 own contact persisted and dashboard refreshed', async () => {
    const old = await profile(s1), email = 'new-contact@example.test';
    try { const r = await post(actors.student01, '/profile/contact', { email }); expect(r.status).toBe(302); expect(r.headers.location).toBe('/dashboard'); expect((await profile(s1)).contact_email).toBe(email); expect((await actors.student01.get('/dashboard')).text).toContain(email); }
    finally { await db.execute('UPDATE students SET contact_email=? WHERE id=?', [old.contact_email, s1]); }
});

test('T27 forbidden contact fields rejected', async () => { const old = await profile(s1); expect((await post(actors.student01, '/profile/contact', { email: 'x@example.test', student_number: 'FAKE' })).status).toBe(400); expect((await rows('SELECT student_number FROM students WHERE id=?', [s1]))[0].student_number).toBe('S2026001'); expect(await profile(s1)).toEqual(old); });

test('T28 invalid contact email', async () => { const old = await profile(s1); expect((await post(actors.student01, '/profile/contact', { email: 'invalid' })).status).toBe(400); expect(await profile(s1)).toEqual(old); });

test('T29 audit deletion blocked', async () => { await expect(db.execute('DELETE FROM audit_logs WHERE id=?', [1])).rejects.toMatchObject({ code: expect.stringMatching(/^(ER_TABLEACCESS_DENIED_ERROR|ER_SIGNAL_EXCEPTION)$/) }); });

test('T30 auditor can inspect actual role assignments', async () => { const r = await actors.auditor01.get('/auditor/roles'); expect(r.status).toBe(200); expect(r.body).toEqual(expect.arrayContaining([expect.objectContaining({ username: 'student01', roles: 'Student' })])); });

test('T31 auditor role cannot be combined with a lecturer account', async () => { const target = (await rows('SELECT id FROM users WHERE username=?', ['lecturer01']))[0].id; const before = await event('ROLE_ASSIGNMENT_DENIED'); expect((await post(actors.admin01, `/admin/users/${target}/roles`, { roleName: 'Security Auditor' })).status).toBe(409); expect((await rows('SELECT ur.user_id FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? AND r.role_name=?', [target, 'Security Auditor'])).length).toBe(0); expect(await event('ROLE_ASSIGNMENT_DENIED')).toBeGreaterThan(before); });

test('T32 Student+Lecturer keeps ownership limits without an assigned course', async () => {
    expect(await roleCount(adminTarget, 'Lecturer')).toBe(0);
    await db.execute('INSERT INTO user_roles(user_id,role_id) VALUES(?,?)', [adminTarget, lecturerRole]);
    try { const x = await login('student02'); expect(x.r.headers.location).toBe('/dashboard'); expect((await x.a.get('/grades/student/' + s2)).status).toBe(200); expect((await x.a.get('/grades/student/' + s1)).status).toBe(403); }
    finally { await db.execute('DELETE FROM user_roles WHERE user_id=? AND role_id=?', [adminTarget, lecturerRole]); }
});

test('T33 legacy auditor role conflict is denied and session is invalidated', async () => { const userId = (await rows('SELECT id FROM users WHERE username=?', ['lecturer02']))[0].id; const roleId = (await rows('SELECT id FROM roles WHERE role_name=?', ['Security Auditor']))[0].id; await db.execute('INSERT INTO user_roles(user_id,role_id) VALUES(?,?)', [userId, roleId]); try { const x = await login('lecturer02'); expect(x.r.headers.location).toBe('/dashboard'); expect((await x.a.get('/dashboard')).status).toBe(403); expect((await x.a.get('/dashboard')).headers.location).toBe('/login'); } finally { await db.execute('DELETE FROM user_roles WHERE user_id=? AND role_id=?', [userId, roleId]); } });

test('T34 restricted database identity', async () => {
    const [identity] = await rows('SELECT CURRENT_USER() AS account');
    expect(identity.account).toMatch(/^urs_test_app@/);
});

test('T35 database denies schema creation', async () => {
    await expect(db.execute('CREATE TABLE privilege_probe(id INT)')).rejects.toMatchObject({ code: 'ER_TABLEACCESS_DENIED_ERROR' });
});

test('T36 invalid grade request audited', async () => {
    const old = await grade(c1);
    const before = await event('REJECTED_GRADE_MODIFICATION');
    expect((await post(actors.lecturer01, '/grades', { studentId: s1, courseId: c1, grade: 101 })).status).toBe(400);
    expect(await grade(c1)).toBe(old);
    expect(await event('REJECTED_GRADE_MODIFICATION')).toBeGreaterThan(before);
});
