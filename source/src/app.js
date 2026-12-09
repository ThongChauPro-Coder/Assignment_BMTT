const express = require('express');
const helmet = require('helmet');
const flash = require('connect-flash');
const csrf = require('csurf');
const session = require('./config/session');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errors');
const app = express();
app.set('view engine', 'ejs');
app.set('views', require('path').join(__dirname, 'views'));
app.disable('x-powered-by');
app.use((req,res,next)=>{res.locals.successMessages=[];res.locals.errorMessages=[];res.locals.currentUser=null;next();});
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "https://cdn.jsdelivr.net"],
            scriptSrc: ["'self'"], imgSrc: ["'self'", "data:"]
        }
    }
}));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(express.json({ limit: '20kb' }));
app.use(session);
app.use(flash());
app.use(csrf());
app.use((req, res, next) => {
    res.locals.csrfToken = req.csrfToken();
    res.locals.successMessages = req.flash('success');
    res.locals.errorMessages = req.flash('error');
    res.locals.currentUser = req.user || null; next()
});
app.use('/assets', express.static(require('path').join(__dirname,'public')));
app.use(routes);
app.use(notFound);
app.use(errorHandler);
module.exports = app;