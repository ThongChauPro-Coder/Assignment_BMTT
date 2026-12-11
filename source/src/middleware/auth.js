const db = require('../config/db');
const { log } = require('../services/audit');
const { hasAuditorRoleConflict } = require('../services/access-policy');
async function requireAuth(req, res, next) {
    try {
        if (req.session.userId && (!req.session.authenticatedAt || Date.now()-req.session.authenticatedAt > 8*60*60*1000)) {
            return req.session.destroy(e=>e?next(e):res.redirect("/login"));
        }
        if (!req.session.userId)
            return res.redirect('/login');
        const [rows] = await db.execute(`SELECT u.id,u.username,u.email,u.display_name,u.account_status,GROUP_CONCAT(r.role_name) roles FROM users u LEFT JOIN user_roles ur ON ur.user_id=u.id LEFT JOIN roles r ON r.id=ur.role_id WHERE u.id=? GROUP BY u.id`, [req.session.userId]);
        const u = rows[0];
        if (!u || u.account_status !== 'active') {
            req.session.destroy(() => { });
            return res.status(401).render('error', { title: 'Session invalid', message: 'Please sign in again.' });
        }
        u.roles = u.roles ? u.roles.split(',') : [];
        if (hasAuditorRoleConflict(u.roles)) {
            await log({
                actor: u.id,
                event: 'ACCESS_DENIED',
                target: 'USER',
                targetId: u.id,
                result: 'DENIED',
                details: { reason: 'INCOMPATIBLE_ROLE_ASSIGNMENT' },
                req
            });
            return req.session.destroy(e => {
                if (e) return next(e);
                res.status(403).render('error', {
                    title: 'Access denied',
                    message: 'Incompatible roles are assigned to this account. Contact an administrator.'
                });
            });
        }
        req.user = u;
        next();
    } catch (e) {
        next(e)
    }
}
module.exports = { requireAuth };
