const mysql = require('mysql2/promise');
const e = require('./env');

module.exports = mysql.createPool({
    host: e.db.host,
    port: e.db.port,
    database: e.db.database,
    user: e.db.user,
    password: e.db.password,

    allowPublicKeyRetrieval:
        e.nodeEnv === 'development' &&
        ['localhost', '127.0.0.1'].includes(e.db.host),

    waitForConnections: true,
    connectionLimit: e.db.connectionLimit,
    charset: 'utf8mb4',
    decimalNumbers: true
});
