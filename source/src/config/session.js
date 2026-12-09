const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const e = require('./env');
const store = new MySQLStore({ host: e.db.host, port: e.db.port, database: e.db.database, user: e.db.user, password: e.db.password, clearExpired: true, checkExpirationInterval: 15 * 60 * 1000, expiration: e.session.maxAge, createDatabaseTable: false });
module.exports = session({ name: e.session.name, secret: e.session.secret, store, resave: false, saveUninitialized: false, rolling: true, cookie: { httpOnly: true, secure: e.nodeEnv === 'production', sameSite: 'lax', maxAge: e.session.maxAge } });
module.exports.store = store;
