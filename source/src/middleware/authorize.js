const { log } = require('../services/audit');
function allowRoles(roles) {
    return async (req, res, next) => {
        if (!req.user || !req.user.roles.some(r => roles.includes(r))) {
            try {
                await log({
                    actor: req.user?.id || null,
                    event: 'ACCESS_DENIED',
                    target: 'ROUTE',
                    targetId: req.path.slice(0,80),
                    result: 'DENIED',
                    details: { requiredRoles: roles }, req
                });
            } catch (e) {
                return next(e);
            }
            return res.status(403).render('error', { title: 'Access denied', message: 'You are not authorized to perform this action.' });
        }
        next();
    }
}
module.exports = { allowRoles };
