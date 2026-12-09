const app = require('./app');
const env = require('./config/env');
const db = require('./config/db');
(async () => {
    try {
        await db.query('SELECT 1');
        app.listen(env.port, () => console.log(`University Records System on ${env.port}`));
    } catch (e) {
        console.error('Startup failed: database unavailable');
        process.exit(1)
    }
})();