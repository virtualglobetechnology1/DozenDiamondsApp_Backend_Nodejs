const jwt = require("jsonwebtoken");

const generateLoginToken = (payload, expiresIn = "3000s") => {
  payload.type = "access";
  return jwt.sign(payload, process.env.JWT_SECRET_KEY);
};

const getClientIp = (req) => {
  const forwarded = req.headers["x-forwarded-for"];
  return forwarded ? forwarded.split(",")[0] : req.socket.remoteAddress;
};

const generateRefreshToken = (payload, expiresIn = "90d") =>{
  payload.type = "refresh";
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET_KEY, expiresIn);
}
module.exports = {
  generateLoginToken,
  getClientIp,
  generateRefreshToken,
};
