const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler");

const withoutAffectingLadder = async (req, res) => {
  try {
    return successResponse(res, 200, "This feature is under development");
  } catch (error) {
    return errorResponse(res, error, req.url);
  }
};

const withAffectingLadder = async (req, res) => {
  try {
    return successResponse(res, 200, "This feature is under development");
  } catch (error) {
    return errorResponse(res, error, req.url);
  }
};

const exitOneSell = async (req, res) => {
  try {
    return successResponse(res, 200, "This feature is under development");
  } catch (error) {
    return errorResponse(res, error, req.url);
  }
};

module.exports = { withoutAffectingLadder, withAffectingLadder, exitOneSell };
