const ApiError = require('./api-error')

class SessionRequestError extends ApiError {
    constructor(message = "Session request error", description, suggestion) {
        super(message, 422, description, suggestion)
    }
}

module.exports = SessionRequestError