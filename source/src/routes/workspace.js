const router = require('express').Router(), db = require('../config/db');
const { requireAuth } = require('../middleware/auth'), { allowRoles } = require('../middleware/authorize'), { log } = require('../services/audit');
const { body, param } = require('express-validator'), { validate } = require('../middleware/validate');
const wrap = f => (q, s, n) => Promise.resolve(f(q, s)).catch(n);
const query = async (sql, args = []) => (await db.execute(sql, args))[0];
const roleAssignments = () => query("SELECT u.username,GROUP_CONCAT(r.role_name ORDER BY r.role_name SEPARATOR ', ') roles FROM users u LEFT JOIN user_roles ur ON ur.user_id=u.id LEFT JOIN roles r ON r.id=ur.role_id GROUP BY u.id ORDER BY u.username");
const roles = ['Student', 'Lecturer', 'Registrar', 'Security Auditor', 'System Administrator'];
const role = r => allowRoles([r]);
const deny = (s) => s.status(403).render('error', { title: 'Access denied', message: 'Operation not permitted.' });
const rules = [['Student', 'Own profile, enrollment, grades; update contact only'], ['Lecturer', 'Assigned course roster and grades; create/update grades only'], ['Registrar', 'Create/update student records; manage enrollment; read grades'], ['Security Auditor', 'Read audit logs and policy only'], ['System Administrator', 'Manage accounts and roles; no automatic academic access']];
router.get('/dashboard', requireAuth, wrap(async (q, s) => {
    const r = q.user.roles, id = q.user.id, data = {};
    if (r.includes('Student')) { data.profile = await query('SELECT u.display_name AS full_name,st.student_number,st.department,st.contact_email FROM students st JOIN users u ON u.id=st.user_id WHERE st.user_id=?', [id]); data.own = await query('SELECT c.course_code,c.course_name,g.grade FROM students st JOIN enrollments e ON e.student_id=st.id JOIN courses c ON c.id=e.course_id LEFT JOIN grades g ON g.student_id=st.id AND g.course_id=c.id WHERE st.user_id=?', [id]); }
    if (r.includes('Lecturer')) data.roster = await query('SELECT c.id course_id,c.course_code,st.id student_id,st.student_number,u.display_name,g.grade FROM courses c JOIN enrollments e ON e.course_id=c.id JOIN students st ON st.id=e.student_id JOIN users u ON u.id=st.user_id LEFT JOIN grades g ON g.student_id=st.id AND g.course_id=c.id WHERE c.lecturer_user_id=?', [id]);
    if (r.includes('Registrar')) { data.students = await query('SELECT st.*,u.display_name FROM students st JOIN users u ON u.id=st.user_id'); data.courses = await query('SELECT id,course_code,course_name FROM courses'); data.enrollments = await query('SELECT e.*,st.student_number,c.course_code FROM enrollments e JOIN students st ON st.id=e.student_id JOIN courses c ON c.id=e.course_id'); data.candidates = await query("SELECT u.id,u.display_name FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id LEFT JOIN students st ON st.user_id=u.id WHERE r.role_name='Student' AND st.id IS NULL"); data.grades = await query('SELECT st.student_number,c.course_code,g.grade FROM grades g JOIN students st ON st.id=g.student_id JOIN courses c ON c.id=g.course_id'); }
    if (r.includes('Security Auditor')) {
        data.logs = await query('SELECT event_time,actor_user_id,event_type,target_type,target_id,result,details FROM audit_logs ORDER BY id DESC LIMIT 200');
        data.rules = rules;
        data.assignments = await roleAssignments();
    }
    if (r.includes('System Administrator')) data.users = await query('SELECT u.id,u.username,u.display_name,u.email,u.account_status,GROUP_CONCAT(r.role_name) roles FROM users u LEFT JOIN user_roles ur ON ur.user_id=u.id LEFT JOIN roles r ON r.id=ur.role_id GROUP BY u.id ORDER BY u.id');
    s.render('workspace', { user: q.user, data, roles });
}));
const studentFields = [body('studentNumber').trim().isLength({ min: 1, max: 40 }), body('department').trim().isLength({ min: 1, max: 120 }), body('email').isEmail().isLength({ max: 190 })];
router.post('/registrar/students', requireAuth, role('Registrar'), body('userId').isInt({ min: 1 }), ...studentFields, validate, wrap(async (q, s) => { const [x] = await db.execute("INSERT INTO students(user_id,student_number,department,contact_email) SELECT u.id,?,?,? FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE u.id=? AND r.role_name='Student'", [q.body.studentNumber, q.body.department, q.body.email, q.body.userId]); if (!x.affectedRows) return deny(s); await log({ actor: q.user.id, event: 'STUDENT_CREATED', target: 'STUDENT', targetId: x.insertId, result: 'SUCCESS', req: q }); s.redirect('/dashboard'); }));
router.post('/registrar/students/:id', requireAuth, role('Registrar'), param('id').isInt({ min: 1 }), ...studentFields, validate, wrap(async (q, s) => { const [x] = await db.execute('UPDATE students SET student_number=?,department=?,contact_email=? WHERE id=?', [q.body.studentNumber, q.body.department, q.body.email, q.params.id]); if (!x.affectedRows) return s.sendStatus(404); await log({ actor: q.user.id, event: 'STUDENT_UPDATED', target: 'STUDENT', targetId: q.params.id, result: 'SUCCESS', req: q }); s.redirect('/dashboard'); }));
router.post('/registrar/enrollments', requireAuth, role('Registrar'), body('studentId').isInt({ min: 1 }), body('courseId').isInt({ min: 1 }), validate, wrap(async (q, s) => { const [x] = await db.execute('INSERT INTO enrollments(student_id,course_id) VALUES(?,?)', [q.body.studentId, q.body.courseId]); await log({ actor: q.user.id, event: 'ENROLLMENT_CREATED', target: 'ENROLLMENT', targetId: x.insertId, result: 'SUCCESS', req: q }); s.redirect('/dashboard'); }));
router.post('/registrar/enrollments/:id/remove', requireAuth, role('Registrar'), param('id').isInt({ min: 1 }), validate, wrap(async (q, s) => { const [x] = await db.execute('DELETE e FROM enrollments e LEFT JOIN grades g ON g.student_id=e.student_id AND g.course_id=e.course_id WHERE e.id=? AND g.id IS NULL', [q.params.id]); if (!x.affectedRows) return s.status(409).render('error', { title: 'Cannot remove', message: 'Enrollment missing or has a grade.' }); await log({ actor: q.user.id, event: 'ENROLLMENT_REMOVED', target: 'ENROLLMENT', targetId: q.params.id, result: 'SUCCESS', req: q }); s.redirect('/dashboard'); }));
router.get('/auditor/policy', requireAuth, role('Security Auditor'), (q, s) => s.json(rules));
router.get('/auditor/roles', requireAuth, role('Security Auditor'), wrap(async (q, s) => {
    s.json(await roleAssignments());
}));
module.exports = router;
