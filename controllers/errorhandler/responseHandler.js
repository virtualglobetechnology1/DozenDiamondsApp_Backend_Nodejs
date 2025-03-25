const { errorLogger } = require("../logs/errorLogger");

const errorResponse = (res, statusCode, message, error = {}, endPoint) => {
  const date = new Date().toISOString();
  console.log("error", error);
  statusCode = error.statusCode || statusCode;
  errorLogger.error(
    `ENDPOINT: ${endPoint} Error: ${error.message} TIME ${date}`
  );
  return res.status(statusCode).send({
    status: false,
    message,
    error: {
      description: error.description || "An unexpected error occurred.",
      suggestion:
        error.suggestion ||
        "Please try again later or contact support if the issue persists.",
      code: error.code || "SERVER_ERROR",
    },
  });
};

const successResponse = (res, statusCode, message, data) => {
  return res.status(statusCode).send({
    status: true,
    message,
    data,
  });
};

class BadRequestError extends Error {
  constructor(message, statusCode = 400, description){
    super(message);
    this.name = "BadRequestError";
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description || message;
  }
}

class SessionRequestError extends Error {
  constructor(message, statusCode = 422, description){
    super(message);
    this.name = "SessionRequestError"
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description || message;
  }
}

class InternalServerError extends Error {
  constructor(message = "Internal server error", statusCode = 500, description) {
    super(message);
    this.name = "InternalServerError";
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description || message;

  }
}

class NotFoundError extends Error {
  constructor(message = "Resource not found", statusCode = 404, description) {
    super(message);
    this.name = "NotFoundError";
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description || message;
  }
}

class AuthorizationError extends Error {
  constructor(message = "Authorization error", statusCode, description) {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description || message;
  }
}

module.exports = { errorResponse, successResponse, BadRequestError, InternalServerError, NotFoundError, AuthorizationError ,SessionRequestError };
