const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const e = require('./env');
const db = require('./db');

const store = new MySQLStore({
    clearExpired: true,
    checkExpirationInterval: 15 * 60 * 1000,
    expiration: e.session.maxAge,
    createDatabaseTable: false,
    endConnectionOnClose: false
}, db);

module.exports = session({
    name: e.session.name,
    secret: e.session.secret,
    store,
    resave: false,
    saveUninitialized: false,
    rolling: true,

    cookie: {
        httpOnly: true,
        secure: e.nodeEnv === 'production',
        sameSite: 'lax',
        maxAge: e.session.maxAge
    }
});

module.exports.store = store;
