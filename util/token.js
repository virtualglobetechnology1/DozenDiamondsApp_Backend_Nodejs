const jwt = require("jsonwebtoken");

const generateLoginToken = (payload, expiresIn = "3000s") => {
  return jwt.sign(payload, process.env.JWT_SECRET_KEY, { expiresIn });
};

const getClientIp = (req) => {
  const forwarded = req.headers["x-forwarded-for"];
  return forwarded ? forwarded.split(",")[0] : req.socket.remoteAddress;
};

module.exports = {
  generateLoginToken,
  getClientIp,
};
