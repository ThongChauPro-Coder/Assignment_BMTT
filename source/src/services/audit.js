const db = require('../config/db');
const blocked = new Set(['password', 'password_hash', 'token', 'session', 'sessionid', 'authorization', 'cookie', 'secret', 'db_password']);
function clean(x) {
    if (Array.isArray(x))
        return x.map(clean);
    if (!x || typeof x !== 'object')
        return x; const o = {};
    for (const [k, v] of Object.entries(x))
        if (!blocked.has(k.toLowerCase()))
            o[k] = clean(v);
    return o;
}
async function log({
    actor = null,
    event,
    target,
    targetId = null,
    result,
    details = {},
    req = null }, connection = db) {
    await connection.execute('INSERT INTO audit_logs(actor_user_id,event_type,target_type,target_id,result,details,source_ip,user_agent) VALUES(?,?,?,?,?,?,?,?)',
        [actor, event, target, targetId, result, JSON.stringify(clean(details)), req?.ip || null, req?.get('user-agent')?.slice(0, 255) || null]);
}
module.exports = { log };
