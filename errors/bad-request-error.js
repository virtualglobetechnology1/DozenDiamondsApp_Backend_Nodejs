const ApiError = require("./api-error")

class BadRequestError extends ApiError {
    constructor(message = "Bad Request", description, errors = [], suggestion){
        super(message, 400, description, suggestion)
        this.errors = errors
    }
}

module.exports = BadRequestError