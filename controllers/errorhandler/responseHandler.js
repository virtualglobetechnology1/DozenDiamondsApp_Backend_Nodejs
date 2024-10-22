const errorResponse = (res, statusCode, message, error = {}) => {
  console.log("error", error);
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

module.exports = { errorResponse, successResponse };
