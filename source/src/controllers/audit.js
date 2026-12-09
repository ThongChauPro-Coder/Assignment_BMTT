const db = require('../config/db');
async function list(req, res, next) {
    try {
        const [logs] = await db.execute('SELECT id,event_time,actor_user_id,event_type,target_type,target_id,result,details FROM audit_logs ORDER BY event_time DESC LIMIT 200');
        res.render('audit', { logs });
    } catch (e) {
        next(e)
    }
}
module.exports = { list };