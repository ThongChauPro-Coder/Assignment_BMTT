require('dotenv').config();
const required = k => { if (!process.env[k]) throw new Error(`Missing environment variable ${k}`); return process.env[k] };
const nodeEnv = process.env.NODE_ENV || 'development';
const dbPassword = Object.prototype.hasOwnProperty.call(process.env, 'DB_PASSWORD')
    ? process.env.DB_PASSWORD
    : required('DB_PASSWORD');
if (nodeEnv === 'production' && !dbPassword)
    throw new Error('Missing environment variable DB_PASSWORD');
const sessionSecret = required('SESSION_SECRET');
if (nodeEnv === 'production' && sessionSecret.length < 32)
    throw new Error('SESSION_SECRET must be at least 32 characters in production');
module.exports = {
    nodeEnv, port: Number(process.env.PORT || 3000),
    db: {
        host: required('DB_HOST'), port: Number(process.env.DB_PORT || 3306),
        database: required('DB_NAME'), user: required('DB_USER'),
        password: dbPassword,
        connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10)
    },
    session: {
        secret: sessionSecret,
        name: process.env.SESSION_NAME || 'urs.sid',
        maxAge: Number(process.env.SESSION_MAX_AGE_MS || 1800000)
    },
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 12),
    rate: {
        windowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS || 900000),
        max: Number(process.env.LOGIN_RATE_LIMIT_MAX || 10)
    }
};
