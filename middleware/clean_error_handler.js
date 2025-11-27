const { errorLogger } = require('../controllers/logs/errorLogger')
const { cleanErrorResponse } = require('../util/error-helper')


const cleanErrorHandler = (err, req, res, next) => {
    const status = err.statusCode || 500
    const logMessage = `${status} - ${err.message} - ${req.method} ${req.originalUrl}`

    if (status >= 500) {
        errorLogger.error(logMessage, { stack: err.stack })
    } else if (status >= 400) {
        errorLogger.warn(logMessage)
    } else {
        errorLogger.info(logMessage)
    }
    cleanErrorResponse(res, err, `${req.method}`, `${req.originalUrl}`)
}

module.exports = cleanErrorHandler