const { error } = require("winston");
const { dd_registrations } = require("../models/user/registrationModel");
const {
  errorResponse,
  UnauthorizedError,
  InternalServerError,
} = require("./errorhandler/responseHandler");

const isAuthenticated = async (req, res, next) => {
  try {
    console.log("here is the authenticated");
    const requestedRegId = parseInt(req.userId ?? req.params.id);
    console.log("here is the userId request:", requestedRegId);
    let retries = 0;
    const maxRetries = 3;

    while (retries < maxRetries) {
      try {
        const isRegisterUser = await dd_registrations.findByPk(requestedRegId, {
          raw: true,
        });
        if (!isRegisterUser) {
          return errorResponse(
            res,
            new UnauthorizedError(
              "Authentication required",
              401,
              "User must be authenticated to access this resource."
            ),
            req.url
          );
        }
        console.log("here is the authenticated");
        return next();
      } catch (error) {
        if (
          error.name === "SequelizeConnectionAcquireTimeoutError" &&
          retries < maxRetries
        ) {
          retries++;
          await new Promise((resolve) => setTimeout(resolve, 1000 * retries)); // Wait before retry
          continue;
        }
        throw error; // Rethrow if not a timeout or retries exhausted
      }
    }
  } catch (error) {
    console.error(error);
    return errorResponse(
      res,
      new InternalServerError(
        "Server error",
        500,
        "An unexpected error occurred while processing the request."
      ),
      req.url
    );
  }
};

module.exports = { isAuthenticated };
