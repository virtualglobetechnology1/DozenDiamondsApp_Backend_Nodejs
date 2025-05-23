const { errorLogger } = require("../logs/errorLogger");

const errorResponse = (res, error, endPoint = "Unknown Endpoint") => {
  try {
    const statusCode = error instanceof Error ? error.statusCode || 500 : 500;
    const message =
      error instanceof Error
        ? error.message || "Internal Server Error"
        : "Internal Server Error";
    const description =
      error instanceof Error
        ? error.description || "An unexpected error occurred."
        : "An unexpected error occurred.";
    const suggestion =
      error instanceof Error
        ? error.suggestion || "Please try again later or contact support."
        : "Please try again later.";

    // Enhanced logging for better debugging
    errorLogger.error(
      `ENDPOINT: ${endPoint} | STATUS: ${statusCode} | ERROR: ${message} | TIME: ${new Date().toISOString()} | STACK: ${
        error.stack || JSON.stringify(error)
      }`
    );

    return res.status(statusCode).json({
      status: false,
      message,
      error: {
        description,
        suggestion,
      },
    });
  } catch (err) {
    console.error("Error in the errorResponse: ", err);
  }
};

const successResponse = (
  res,
  statusCode = 200,
  message = "Request successful",
  data = {},
  extras = {}
) => {
  // Ensure res is a valid response object
  if (
    !res ||
    typeof res.status !== "function" ||
    typeof res.send !== "function"
  ) {
    console.error("Invalid response object provided.");
    return;
  }

  // Ensure statusCode is a valid HTTP status code
  if (typeof statusCode !== "number" || statusCode < 100 || statusCode > 599) {
    console.warn("Invalid statusCode provided. Defaulting to 200.");
    statusCode = 200;
  }

  // Ensure message is a string
  if (typeof message !== "string") {
    console.warn(
      "Invalid message provided. Defaulting to a generic success message."
    );
    message = "Request successful";
  }

  // Ensure data is an object or an array
  if (typeof data !== "object") {
    console.warn(
      "Invalid data format. Expected an object or array. Sending empty object instead."
    );
    data = {};
  }

  try {
    return res.status(statusCode).send({
      status: true,
      message,
      data,
      ...extras,
    });
  } catch (error) {
    console.error("Error while sending success response:", error.message);
  }
};

class BadRequestError extends Error {
  constructor(message, statusCode = 400, description) {
    super(message);
    this.name = "BadRequestError";
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description || message;
  }
}

class SessionRequestError extends Error {
  constructor(message, statusCode = 422, description) {
    super(message);
    this.name = "SessionRequestError"
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description || message;
  }
}

class InternalServerError extends Error {
  constructor(
    message = "Internal server error",
    statusCode = 500,
    description
  ) {
    super(message);
    this.name = "InternalServerError";
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description ;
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


class ForbiddenError extends Error {
  constructor(message, statusCode = 403, description) {
    super(message);
    this.name = "ForbiddenError";
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description || message;
  }
}

class UnauthorizedError extends Error {
  constructor(message, statusCode = 401, description) {
    super(message);
    this.name = "UnauthorizedError";
    this.statusCode = statusCode;
    this.code = statusCode;
    this.description = description || message;
  }
}

module.exports = {
  errorResponse,
  successResponse,
  BadRequestError,
  InternalServerError,
  NotFoundError,
  ForbiddenError,
  UnauthorizedError,
  AuthorizationError,
  SessionRequestError
};

