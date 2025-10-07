const ApiError = require('./api-error')

class InternalServerError extends ApiError {
    constructor(message = "Internal server error", description, suggestion){
        super(message, 500, description, suggestion)
    }
}

module.exports = InternalServerError