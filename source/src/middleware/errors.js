function notFound(req, res) {
    res.status(404).render('error', { title: 'Not found', message: 'The requested page could not be found.' });
}
function errorHandler(err, req, res, next) {

    if (process.env.NODE_ENV === 'test') {
        console.error('[TEST ERROR]', {
            method: req.method,
            path: req.path,
            name: err.name,
            code: err.code,
            message: err.message,
            sqlState: err.sqlState,
            stack: err.stack
        });
    }

    if (process.env.NODE_ENV !== 'test')
        console.error('Request failed:', err.name);
    if (res.headersSent)
        return next(err);
    res.status(err.status || 500).render('error', { title: 'Request failed', message: 'The server could not complete the request.' });
}
module.exports = { notFound, errorHandler };
