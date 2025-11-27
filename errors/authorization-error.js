const ApiError = require('./api-error')

class AuthorizationError extends ApiError {
    constructor(message = "Authorization error", description, suggestion) {
        super(message, 403, description, suggestion)
    }
}

module.exports = AuthorizationError
