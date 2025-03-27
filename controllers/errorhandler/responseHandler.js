const { errorLogger } = require("../logs/errorLogger");

const errorResponse = (res, statusCode, user_message, error = {}, endPoint) => {
  let message = user_message != null ? user_message : "Internal server error";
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
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "BadRequestError";
    this.statusCode = statusCode;
    this.code = statusCode;
  }
}

class InternalServerError extends Error {
  constructor(message = "Internal server error", statusCode = 500) {
    super(message);
    this.name = "InternalServerError";
    this.statusCode = statusCode;
    this.code = statusCode;
  }
}

class NotFoundError extends Error {
  constructor(message = "Resource not found", statusCode = 404) {
    super(message);
    this.name = "NotFoundError";
    this.statusCode = statusCode;
    this.code = statusCode;
  }
}

module.exports = {
  errorResponse,
  successResponse,
  BadRequestError,
  InternalServerError,
  NotFoundError,
};
