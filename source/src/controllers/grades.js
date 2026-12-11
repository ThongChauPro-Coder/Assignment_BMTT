const { transaction } = require('../services/transaction');
const db = require('../config/db'); const { log } = require('../services/audit');
const { canViewStudentRecord } = require('../services/access-policy');
async function renderFor(req, res, studentId) {
    const [s] = await db.execute('SELECT st.id,st.student_number,st.department,u.display_name FROM students st JOIN users u ON u.id=st.user_id WHERE st.id=?', [studentId]);
    if (!s.length) return res.status(404).render('error', {
        title: 'Not found',
        message: 'Student record not found.'
    });
    const isStudent = req.user.roles.includes('Student');
    const isLecturer = req.user.roles.includes('Lecturer');
    const isRegistrar = req.user.roles.includes('Registrar');
    let isOwnRecord = false;
    if (isStudent) {
        const [own] = await db.execute('SELECT id FROM students WHERE id=? AND user_id=?', [studentId, req.user.id]);
        isOwnRecord = own.length > 0;
    }
    let isAssignedRoster = false;
    if (!isOwnRecord && !isRegistrar && isLecturer) {
        const [scope] = await db.execute('SELECT 1 FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND c.lecturer_user_id=? LIMIT 1', [studentId, req.user.id]);
        isAssignedRoster = scope.length > 0;
    }
    if (!canViewStudentRecord(req.user.roles, { isOwnRecord, isAssignedRoster })) {
        if (isStudent || isLecturer) {
            await log({
                actor: req.user.id,
                event: 'REJECTED_OTHER_USER_RECORD_ACCESS',
                target: 'STUDENT',
                targetId: studentId,
                result: 'DENIED',
                details: { action: 'VIEW_GRADES' },
                req
            });
        }
        return res.status(403).render('error', { title: 'Access denied', message: 'Your role cannot view grades.' });
    }
    const lecturerScopeOnly = isLecturer && !isRegistrar && !isOwnRecord;
    const gradeSql = 'SELECT g.id,g.grade,c.id course_id,c.course_code,c.course_name,g.updated_at FROM grades g JOIN courses c ON c.id=g.course_id JOIN enrollments e ON e.student_id=g.student_id AND e.course_id=g.course_id WHERE g.student_id=?' + (lecturerScopeOnly ? ' AND c.lecturer_user_id=?' : '') + ' ORDER BY c.course_code';
    const gradeParams = lecturerScopeOnly ? [studentId, req.user.id] : [studentId];
    const [grades] = await db.execute(gradeSql, gradeParams);
    res.render('grades', { student: s[0], grades, canModify: isLecturer && !isRegistrar && !isOwnRecord });
}
async function mine(req, res, next) {
    try {
        const [s] = await db.execute('SELECT id FROM students WHERE user_id=?', [req.user.id]);
        if (!s.length) return res.status(404).render('error', { title: 'Not found', message: 'Student profile not found.' });
        return await renderFor(req, res, s[0].id);
    } catch (e) {
        next(e)
    }
}
async function byId(req, res, next) {
    try {
        return await renderFor(req, res, Number(req.params.studentId));
    } catch (e) {
        next(e)
    }
}
async function save(req, res, next) {
    try {
        const respond = await transaction(async cx => {
        const studentId = Number(req.body.studentId),
            courseId = Number(req.body.courseId),
            grade = Number(req.body.grade);
        const [c] = await cx.execute('SELECT id,lecturer_user_id FROM courses WHERE id=? FOR UPDATE', [courseId]);
        const [en] = await cx.execute('SELECT id FROM enrollments WHERE student_id=? AND course_id=? FOR UPDATE', [studentId, courseId]);
        const ok = req.user.roles.includes('Lecturer') && !req.user.roles.includes('Registrar') && !req.user.roles.includes('Security Auditor') && !(await cx.execute('SELECT 1 FROM students WHERE id=? AND user_id=?',[studentId,req.user.id]))[0].length && c.length && Number(c[0].lecturer_user_id) === Number(req.user.id) && en.length;
        if (!ok) {
            await log({
                actor: req.user.id, event: 'REJECTED_GRADE_MODIFICATION',
                target: 'GRADE',
                targetId: `student:${studentId};course:${courseId}`,
                result: 'DENIED',
                details: {}, req
            }, cx);
            return () => res.status(403).render('error', { title: 'Access denied', message: 'Grade modification is not permitted.' });
        }
        await cx.execute('INSERT INTO grades(student_id,course_id,grade,updated_by) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE grade=VALUES(grade),updated_by=VALUES(updated_by)', [studentId, courseId, grade, req.user.id]); await log({ actor: req.user.id, event: 'GRADE_CREATED_OR_MODIFIED', target: 'GRADE', targetId: `student:${studentId};course:${courseId}`, result: 'SUCCESS', details: {}, req }, cx); req.flash('success', 'Grade saved.'); return () => res.redirect(`/dashboard`);
    });
        return respond();
    } catch (e) { next(e) }
}
module.exports = { mine, byId, save };
