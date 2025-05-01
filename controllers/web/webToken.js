const jwt = require("jsonwebtoken");
const {
  errorResponse,
  ForbiddenError,
} = require("../errorhandler/responseHandler");
const { UnauthorizedError } = require("socketio-jwt");

const config = process.env;
const verifyWebToken = (req, res, next) => {
  const token = req.body.token || req.query.token || req.headers.authorization;

  if (!token) {
    return errorResponse(
      res,
      new ForbiddenError(
        "Token Required",
        403,
        "A token is required for authentication.",
        "Please include an authentication token in your request headers and try again. You may need to log in or register. Contact support if you need further assistance."
      ),
      req.url
    );
  }
  try {
    const decoded = jwt.verify(token, config.JWT_SECRET_KEY_WEB);
    req.user = decoded;
  } catch (err) {
    console.log("here is the error from the catch: ", err);
    return errorResponse(
      res,
      new UnauthorizedError(
        "Invalid Token",
        401,
        "The token provided is invalid or has expired.",
        "Please provide a valid token with your request. Contact support if you continue to experience issues."
      ),
      req.url
    );
  }
  return next();
};

module.exports = verifyWebToken;
