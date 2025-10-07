const ApiError = require('./api-error')

class NotFoundError extends ApiError {
    constructor(message = "Resource not found", description, suggestion) {
        super(message, 404, description, suggestion)
    }
}

module.exports = NotFoundError