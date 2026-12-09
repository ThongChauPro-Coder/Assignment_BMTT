const db = require('../config/db');
async function requireAuth(req, res, next) {
    try {
        if (!req.session.userId)
            return res.redirect('/login');
        const [rows] = await db.execute(`SELECT u.id,u.username,u.email,u.display_name,u.account_status,GROUP_CONCAT(r.role_name) roles FROM users u LEFT JOIN user_roles ur ON ur.user_id=u.id LEFT JOIN roles r ON r.id=ur.role_id WHERE u.id=? GROUP BY u.id`, [req.session.userId]);
        const u = rows[0];
        if (!u || u.account_status !== 'active') {
            req.session.destroy(() => { });
            return res.status(401).render('error', { title: 'Session invalid', message: 'Please sign in again.' });
        }
        u.roles = u.roles ? u.roles.split(',') : [];
        req.user = u;
        next();
    } catch (e) {
        next(e)
    }
}
module.exports = { requireAuth };
