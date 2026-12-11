const { transaction } = require('../services/transaction');
const db = require('../config/db'); const bcrypt = require('bcrypt'); const env = require('../config/env'); const { log } = require('../services/audit');
const { hasAuditorRoleConflict } = require('../services/access-policy');
async function profile(req, res, next) {
    try {
        const id = Number(req.params.id || req.user.id);
        if (req.user.roles.includes('Student') && id !== Number(req.user.id)) {
            await log({
                actor: req.user.id, event: 'REJECTED_OTHER_USER_RECORD_ACCESS',
                target: 'USER_PROFILE', targetId: id, result: 'DENIED',
                details: { action: 'VIEW_PROFILE' }, req
            });
            return res.status(403).render('error', { title: 'Access denied', message: 'You may view only your own profile.' });
        }
        const [rows] = await db.execute('SELECT u.id,u.username,u.email,u.display_name,u.account_status,s.contact_email FROM users u JOIN students s ON s.user_id=u.id WHERE u.id=?', [id]);
        if (!rows.length) return res.status(404).render('error', { title: 'Not found', message: 'User not found.' });
        res.render('profile', { profile: rows[0], isOwn: id === Number(req.user.id) });
    } catch (e) {
        next(e)
    }
}
async function updateContact(req, res, next) {
    try {
        const respond = await transaction(async cx => {
            const [result] = await cx.execute('UPDATE students SET contact_email=? WHERE user_id=?', [req.body.email, req.user.id]);
            if (!result.affectedRows) return () => res.status(404).render('error', { title: 'Not found', message: 'Student profile not found.' });
            await log({ actor: req.user.id, event: 'CONTACT_UPDATED', target: 'STUDENT', targetId: req.user.id, result: 'SUCCESS', req }, cx);
            req.flash('success', 'Contact email updated.'); return () => res.redirect('/dashboard');
        });
        return respond();
    } catch (e) { next(e) }
}
async function list(req, res, next) {
    try {
        const [users] = await db.execute(`SELECT u.id,u.username,u.email,u.display_name,u.account_status,GROUP_CONCAT(r.role_name SEPARATOR ', ') roles FROM users u LEFT JOIN user_roles ur ON ur.user_id=u.id LEFT JOIN roles r ON r.id=ur.role_id GROUP BY u.id ORDER BY u.id`); res.render('users', { users });
    } catch (e) { next(e) }
}
async function create(req, res, next) {
    let cx;
    try {
        cx = await db.getConnection();
        await cx.beginTransaction();
        const hash = await bcrypt.hash(req.body.password, env.bcryptRounds);
        const [u] = await cx.execute('INSERT INTO users(username,email,password_hash,display_name) VALUES(?,?,?,?)', [req.body.username, req.body.email, hash, req.body.displayName]);
        const [r] = await cx.execute('SELECT id FROM roles WHERE role_name=?', [req.body.roleName]);
        if (!r.length) throw new Error('Unknown role');
        await cx.execute('INSERT INTO user_roles(user_id,role_id,assigned_by) VALUES(?,?,?)', [u.insertId, r[0].id, req.user.id]);

        await log({
            actor: req.user.id,
            event: 'USER_CREATED',
            target: 'USER',
            targetId: u.insertId,
            result: 'SUCCESS',
            details: {
                username: req.body.username,
                roleName: req.body.roleName
            }, req
        }, cx);
        await log({ actor: req.user.id, event: 'ROLE_ASSIGNED', target: 'USER', targetId: u.insertId, result: 'SUCCESS', details: { roleName: req.body.roleName }, req }, cx);
        await cx.commit();
        req.flash('success', 'User created.'); res.redirect('/admin/users');
    } catch (e) {
        if (cx) await cx.rollback();
        if (e.code === 'ER_DUP_ENTRY')
            return res.status(409).render('error', { title: 'Conflict', message: 'Username or email already exists.' });
        next(e);
    }
    finally {
        if (cx) cx.release()
    }
}
async function status(req, res, next) {
    try {
        const respond = await transaction(async cx => {
            const id = Number(req.params.id),
                status = req.body.status;
            if (id === Number(req.user.id) && status === 'disabled')
                return () => res.status(400).render('error', { title: 'Invalid operation', message: 'You cannot disable your own account.' });
            const [r] = await cx.execute('UPDATE users SET account_status=? WHERE id=?', [status, id]);
            if (!r.affectedRows) return () => res.status(404).render('error', { title: 'Not found', message: 'User not found.' });
            await log({
                actor: req.user.id,
                event: status === 'disabled' ? 'USER_DISABLED' : 'USER_ENABLED',
                target: 'USER',
                targetId: id,
                result: 'SUCCESS',
                details: { status }, req
            }, cx);
            return () => res.redirect('/admin/users');
        });
        return respond();
    } catch (e) {
        next(e)
    }
}
async function assign(req, res, next) {
    try {
        const id = Number(req.params.id);
        const roleName = req.body.roleName;
        if (id === Number(req.user.id)) return res.sendStatus(403);
        const outcome = await transaction(async cx => {
            // Serialize role changes for the same target user.
            const [target] = await cx.execute('SELECT id FROM users WHERE id=? FOR UPDATE', [id]);
            if (!target.length) return 'NOT_FOUND';
            const [current] = await cx.execute(
                'SELECT r.role_name FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? FOR SHARE', [id]);
            const proposedRoles = [...new Set([...current.map(row => row.role_name), roleName])];
            if (hasAuditorRoleConflict(proposedRoles)) {
                await log({
                    actor: req.user.id, event: 'ROLE_ASSIGNMENT_DENIED',
                    target: 'USER', targetId: id, result: 'DENIED',
                    details: { roleName, reason: 'AUDITOR_MUST_USE_SEPARATE_ACCOUNT' }, req
                }, cx);
                return 'CONFLICT';
            }
            const [roles] = await cx.execute('SELECT id FROM roles WHERE role_name=? FOR SHARE', [roleName]);
            if (!roles.length) return 'INVALID_ROLE';
            if (!current.some(row => row.role_name === roleName)) {
                await cx.execute('INSERT INTO user_roles(user_id,role_id,assigned_by) VALUES(?,?,?)',
                    [id, roles[0].id, req.user.id]);
                await log({
                    actor: req.user.id, event: 'ROLE_ASSIGNED', target: 'USER',
                    targetId: id, result: 'SUCCESS', details: { roleName }, req
                }, cx);
            }
            return 'OK';
        });
        if (outcome === 'NOT_FOUND') return res.status(404).render('error', { title: 'Not found', message: 'User not found.' });
        if (outcome === 'CONFLICT') return res.status(409).render('error', { title: 'Role conflict', message: 'Security Auditor must use a separate account from other roles.' });
        if (outcome === 'INVALID_ROLE') return res.status(400).render('error', { title: 'Invalid role', message: 'Unknown role.' });
        return res.redirect('/admin/users');
    } catch (e) { return next(e); }
}
async function remove(req, res, next) {
    try {
        const respond = await transaction(async cx => {
            const id = Number(req.params.id);
            if (id === Number(req.user.id)) return () => res.sendStatus(403);
            const [target] = await cx.execute('SELECT id FROM users WHERE id=? FOR UPDATE', [id]);
            if (!target.length) return () => res.status(404).render('error', { title: 'Not found', message: 'User not found.' });
            const [removed] = await cx.execute('DELETE ur FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? AND r.role_name=?', [id, req.body.roleName]);
            if (removed.affectedRows) await log({
                actor: req.user.id,
                event: 'ROLE_REMOVED',
                target: 'USER',
                targetId: id,
                result: 'SUCCESS',
                details: { roleName: req.body.roleName },
                req
            }, cx);
            return () => res.redirect('/admin/users');
        });
        return respond();
    } catch (e) { next(e) }
}
module.exports = { profile, updateContact, list, create, status, assign, remove };
