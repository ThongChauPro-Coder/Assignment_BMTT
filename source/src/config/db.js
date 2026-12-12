const mysql = require('mysql2/promise');
const e = require('./env');

const isLocalDatabase = ['localhost', '127.0.0.1'].includes(e.db.host);
const isLocalEnvironment = ['development', 'test'].includes(e.nodeEnv);

module.exports = mysql.createPool({
    host: e.db.host,
    port: e.db.port,
    database: e.db.database,
    user: e.db.user,
    password: e.db.password,

    allowPublicKeyRetrieval:
        isLocalEnvironment && isLocalDatabase,

    waitForConnections: true,
    connectionLimit: e.db.connectionLimit,
    charset: 'utf8mb4',
    decimalNumbers: true
});
