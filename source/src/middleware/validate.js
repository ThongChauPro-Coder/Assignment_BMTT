const { validationResult } = require('express-validator');
function validate(req, res, next) {
    const e = validationResult(req);
    if (!e.isEmpty())
        return res.status(400).render('error', { title: 'Invalid input', message: 'Submitted information is invalid.' });
    next();
}
module.exports = { validate };
