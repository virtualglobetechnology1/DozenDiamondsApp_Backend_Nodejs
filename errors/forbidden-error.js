const ApiError = require("./api-error")

class ForbiddenError extends ApiError {
    constructor(message = "Forbidden", description, suggestion) {
        super(message, 403, description, suggestion)
    }
}

module.exports = ForbiddenError