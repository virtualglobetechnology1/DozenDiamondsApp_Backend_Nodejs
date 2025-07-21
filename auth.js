const jwt = require("jsonwebtoken");
const {
  errorResponse,
  ForbiddenError,
  UnauthorizedError,
} = require("./controllers/errorhandler/responseHandler");
const config = process.env;
const   verifyToken = (req, res, next) => {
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
  const decoded = jwt.verify(token, config.JWT_SECRET_KEY);
  if(req.params.id != null){
    req.user = req.params.id ;
  }else{
    req.user = decoded;
  }
  console.log("here is the req.url", req.user,req.params.id);
  } catch (err) {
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

module.exports = verifyToken;
