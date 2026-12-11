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
const integer = (key, fallback, min, max) => { const value = Number(process.env[key] || fallback); if (!Number.isSafeInteger(value) || value < min || value > max) throw Error(`Invalid ${key}`); return value; };
if (nodeEnv !== 'test' && (!dbPassword || required('SESSION_SECRET').length < 32)) throw Error('Database password and session secret (32+ characters) required');
if (nodeEnv !== 'test' && /^(root|admin)$/i.test(required('DB_USER'))) throw Error('Use a dedicated restricted database account');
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
        maxAge: integer('SESSION_MAX_AGE_MS',1800000,60000,86400000)
    },
    bcryptRounds: integer('BCRYPT_ROUNDS',12,10,15),
    rate: {
        windowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS || 900000),
        max: Number(process.env.LOGIN_RATE_LIMIT_MAX || 10)
    }
};
