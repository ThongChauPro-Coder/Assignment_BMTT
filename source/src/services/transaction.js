const db = require('../config/db');
async function transaction(work) {
    const cx = await db.getConnection();
    try { await cx.beginTransaction(); const result = await work(cx); await cx.commit(); return result; }
    catch (error) { await cx.rollback(); throw error; }
    finally { cx.release(); }
}
module.exports = { transaction };
