class ApiError extends Error {
    constructor(message, statusCode, description, suggestion) {
        super(message);
        this.name = this.constructor.name;
        this.statusCode = statusCode || 500;
        this.description = description || message;
        this.suggestion = suggestion || "Please try again later or contact support.";
        Error.captureStackTrace(this, this.constructor);
    }
}
module.exports = ApiError