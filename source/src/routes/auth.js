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
    legacyHeaders: false
});
router.get('/login', c.show);
router.post(
    '/login',
    limiter,
    body('username').trim().isLength({ min: 1, max: 80 }),
    body('password').isLength({ min: 1, max: 200 }),
    validate,
    c.login
);
router.post('/logout', requireAuth, c.logout);
module.exports = router;
