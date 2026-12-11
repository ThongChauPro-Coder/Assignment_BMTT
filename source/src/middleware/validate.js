const { log } = require('../services/audit');
const { validationResult } = require('express-validator');
async function validate(req, res, next) {
    const e = validationResult(req);
    if (!e.isEmpty()) {
        try {
            if (req.path === "/login" || req.path === "/grades") await log({actor:req.user?.id,event:req.path === "/login" ? "LOGIN_FAILED" : "REJECTED_GRADE_MODIFICATION",target:req.path === "/login" ? "USER" : "GRADE",result:"DENIED",details:{reason:"INVALID_INPUT"},req});
        } catch (error) { return next(error); }
        return res.status(400).render('error', { title: 'Invalid input', message: 'Submitted information is invalid.' });
    }
    next();
}
module.exports = { validate };
