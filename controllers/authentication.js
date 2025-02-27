const { error } = require("winston");
const { dd_registrations } = require("../models/user/registrationModel");
const { errorResponse } = require("./errorhandler/responseHandler");

const isAuthenticated = async (req, res, next) => {
  try {
    const requestedRegId = parseInt(req.params.id);
    let retries = 0;
    const maxRetries = 3;

    while (retries < maxRetries) {
      try {
        const isRegisterUser = await dd_registrations.findByPk(requestedRegId, {
          raw: true,
        });
        if (!isRegisterUser) {
          return res
            .status(401)
            .json({ status: false, message: "Authentication required" });
        }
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
    return errorResponse(res, 500, "Server error", error);
  }
};

module.exports = { isAuthenticated };
