const { errorLogger } = require("../logs/errorLogger");

const errorResponse = (
  res,
  statusCode,
  user_message,
  error = {},
  endPoint = "Unknown Endpoint"
) => {
  let finalError = error || {};
  let message =
    typeof user_message === "string" ? user_message : "Internal server error";
  let date = new Date().toISOString();

  try {
    if (typeof error === "object" && error !== null) {
      statusCode = error.statusCode || statusCode || 500;
      const errorMessage =
        typeof error.message === "string"
          ? error.message
          : "No error message provided";

      errorLogger.error(
        `ENDPOINT: ${endPoint} | Error: ${errorMessage} | TIME: ${date} | at Stack: ${
          error.stack || JSON.stringify(error)
        }`
      );

      return res.status(statusCode).send({
        status: false,
        message,
        error: {
          description:
            typeof error.description === "string"
              ? error.description
              : "An unexpected error occurred.",
          suggestion:
            typeof error.suggestion === "string"
              ? error.suggestion
              : "Please try again later or contact support if the issue persists.",
          code: typeof error.code === "string" ? error.code : "SERVER_ERROR",
        },
      });
    } else {
      throw new Error("Invalid error object provided");
    }
  } catch (catchError) {
    finalError = catchError;
    errorLogger.error(
      `ENDPOINT: ${endPoint} | Catch Block Error: ${finalError.message} | TIME: ${date}`
    );

    return res.status(500).send({
      status: false,
      message: "Internal Server Error",
      error: {
        description: finalError.message || "An unexpected error occurred.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
        code: "SERVER_ERROR",
      },
    });
  } finally {
    console.log(
      "Error on the endpoint:",
      endPoint,
      "Error Details:",
      finalError
    );
  }
};

const successResponse = (
  res,
  statusCode = 200,
  message = "Request successful",
  data = {}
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
    });
  } catch (error) {
    console.error("Error while sending success response:", error.message);
  }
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
