const bcrypt = require('bcrypt');
const db = require('../config/db');
const env = require('../config/env');
const { log } = require('../services/audit');
const DUMMY_HASH = bcrypt.hashSync('dummy-password-never-valid', env.bcryptRounds);
async function show(req, res) {
    res.render('login');
}
async function login(req, res, next) {
    try {
        const username = String(req.body.username || '').trim(),
            password = String(req.body.password || '');
        const [rows] = await db.execute('SELECT id,username,password_hash,account_status FROM users WHERE username=? LIMIT 1', [username]);
        const u = rows[0]; const match = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
        if (!u || !match || u.account_status !== 'active') {
            await log({ actor: u?.id || null, event: 'LOGIN_FAILED', target: 'USER', targetId: u?.id || null, result: 'FAILURE', details: { reason: 'Invalid credentials or inactive account' }, req });
            req.flash('error', 'Invalid username or password.');
            return res.redirect('/login');
        }
        await new Promise((ok, no) => req.session.regenerate(e => e ? no(e) : ok()));
        req.session.userId = u.id;
        req.session.authenticatedAt = Date.now();
        await log({
            actor: u.id, event: 'LOGIN_SUCCESS',
            target: 'USER',
            targetId: u.id,
            result: 'SUCCESS',
            details: { username: u.username }, req
        });
        await new Promise((ok, no) => req.session.save(e => e ? no(e) : ok()));
        res.redirect('/dashboard');
    } catch (e) { next(e) }
}
async function logout(req, res, next) {
    try {
        const actor = req.user.id;
        await new Promise((ok,no)=>req.session.destroy(e=>e?no(e):ok()));
        res.clearCookie(env.session.name,{httpOnly:true,secure:env.nodeEnv==='production',sameSite:'lax'});
        await log({actor,event:'LOGOUT',target:'SESSION',result:'SUCCESS',req});
        res.redirect('/login');
    } catch(e) { next(e); }
}
module.exports = { show, login, logout };
