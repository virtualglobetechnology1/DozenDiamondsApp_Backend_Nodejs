
const jwt = require("jsonwebtoken");
const config = process.env;
const verifyToken = (req, res, next) => {
       
        
  const token =
    req.body.token || req.query.token || req.headers.authorization;

  if (!token) {

    return res.status(403).send({
      status: false,
      message: "Token Required",
      error: {
        description: "A token is required for authentication.",
        suggestion: "Please include an authentication token in your request headers and try again.you may need to log in or register. Contact support if you need further assistance."
      }
    });
  }
  try {
    const decoded = jwt.verify(token, config.JWT_SECRET_KEY);
    req.user = decoded;
  } catch (err) {
    return res.status(401).send({
      status: false,
      message: "Invalid Token",
      error: {
        description: "The token provided is invalid or has expired.",
        suggestion: "Please provide a valid token with your request . Contact support if you continue to experience issues."
      }
    });
  }
  return next();
};

module.exports = verifyToken;