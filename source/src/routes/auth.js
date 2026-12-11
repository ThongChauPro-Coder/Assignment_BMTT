const { log } = require('../services/audit');
const router = require('express').Router();
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const c = require('../controllers/auth');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const limiter = rateLimit({
    windowMs: env.rate.windowMs,
    max: env.rate.max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: async (req,res,next) => { try { await log({event:"LOGIN_FAILED",target:"USER",result:"DENIED",details:{reason:"RATE_LIMIT"},req}); res.sendStatus(429); } catch(e) { next(e); } }
});
router.get('/login', c.show);
router.post(
    '/login',
    limiter,
    body('username').isString().bail().trim().isLength({ min: 1, max: 80 }),
    body('password').isString().bail().isLength({ min: 1, max: 72 }).custom(v=>Buffer.byteLength(v,'utf8')<=72),
    validate,
    c.login
);
router.post('/logout', requireAuth, c.logout);
module.exports = router;
