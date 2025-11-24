const ApiError = require('./api-error')

class UnauthorizedError extends ApiError {
    constructor(message = "Unauthorized", description, suggestion){
        super(message, 401, description, suggestion)
    }
}

module.exports = UnauthorizedError