require('dotenv').config();
const required = k => { if (!process.env[k]) throw new Error(`Missing environment variable ${k}`); return process.env[k] };
module.exports = {
    nodeEnv: process.env.NODE_ENV || 'development', port: Number(process.env.PORT || 3000),
    db: {
        host: required('DB_HOST'), port: Number(process.env.DB_PORT || 3306),
        database: required('DB_NAME'), user: required('DB_USER'),
        password: required('DB_PASSWORD'),
        connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10)
    },
    session: {
        secret: required('SESSION_SECRET'),
        name: process.env.SESSION_NAME || 'urs.sid',
        maxAge: Number(process.env.SESSION_MAX_AGE_MS || 1800000)
    },
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 12),
    rate: {
        windowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS || 900000),
        max: Number(process.env.LOGIN_RATE_LIMIT_MAX || 10)
    }
};
