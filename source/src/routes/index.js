const router = require('express').Router();
const { body, param } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const { allowRoles } = require('../middleware/authorize');
const { validate } = require('../middleware/validate');
const auth = require('./auth');
const grades = require('../controllers/grades');
const users = require('../controllers/users');
const audit = require('../controllers/audit');
router.use(auth);
router.get('/', (q, s) => s.redirect(q.session.userId ? '/dashboard' : '/login'));
router.use(require('./workspace'));
router.get('/profile', requireAuth, allowRoles(['Student']), users.profile);
router.post('/profile/contact', requireAuth, allowRoles(['Student']), body('email').isString().bail().isEmail().isLength({max:190}), body().custom(v=>Object.keys(v).every(k=>['email','_csrf'].includes(k))), validate, users.updateContact);
router.get('/grades/my', requireAuth, allowRoles(['Student']), grades.mine);
router.get(
    '/grades/student/:studentId',
    requireAuth,
    allowRoles(['Student', 'Lecturer', 'Registrar']),
    param('studentId').isInt({ min: 1 }),
    validate,
    grades.byId
);
router.post(
    '/grades',
    requireAuth,
    body('studentId').isInt({ min: 1 }),
    body('courseId').isInt({ min: 1 }),
    body('grade').isFloat({ min: 0, max: 100 }),
    validate, grades.save
);
router.get('/admin/users', requireAuth, allowRoles(['System Administrator']), users.list);
router.post(
    '/admin/users',
    requireAuth,
    allowRoles(['System Administrator']),
    body('username').isString().bail().trim().isLength({ min: 3, max: 80 }).matches(/^[a-zA-Z0-9_.-]+$/),
    body('email').isString().bail().isEmail().isLength({max:190}), body('displayName').isString().bail().trim().isLength({ min: 2, max: 150 }),
    body('password').isString().isLength({ min: 12 }).custom(v=>Buffer.byteLength(v,'utf8')<=72),
    body('roleName').isIn(['Student', 'Lecturer', 'Registrar', 'Security Auditor', 'System Administrator']),
    validate,
    users.create
);
router.post(
    '/admin/users/:id/status',
    requireAuth,
    allowRoles(['System Administrator']),
    param('id').isInt({ min: 1 }),
    body('status').isIn(['active', 'disabled']),
    validate,
    users.status
);
router.post(
    '/admin/users/:id/roles',
    requireAuth,
    allowRoles(['System Administrator']),
    param('id').isInt({ min: 1 }),
    body('roleName').isIn(['Student', 'Lecturer', 'Registrar', 'Security Auditor', 'System Administrator']),
    validate,
    users.assign
);
router.post(
    '/admin/users/:id/roles/remove',
    requireAuth,
    allowRoles(['System Administrator']),
    param('id').isInt({ min: 1 }),
    body('roleName').isIn(['Student', 'Lecturer', 'Registrar', 'Security Auditor', 'System Administrator']),
    validate,
    users.remove
);
router.get('/auditor/audit', requireAuth, allowRoles(['Security Auditor']), audit.list);
module.exports = router;
