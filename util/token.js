const jwt = require("jsonwebtoken");

const generateLoginToken = (payload) => {
  payload.type = "access";
  return jwt.sign(payload, process.env.JWT_SECRET_KEY, { noTimestamp: true });
};

const getClientIp = (req) => {
  const forwarded = req.headers["x-forwarded-for"];
  return forwarded ? forwarded.split(",")[0] : req.socket.remoteAddress;
}; 

const generateRefreshToken = (payload, expiresIn = "90d") =>{
  console.log("process.env.JWT_REFRESH_SECRET_KEY",process.env.JWT_REFRESH_SECRET_KEY)
const tokenPayload = {
  ...payload,
  type: "refresh",
};
  return jwt.sign(tokenPayload, process.env.JWT_REFRESH_SECRET_KEY, {
    expiresIn,
    subject: "Stack",
  });
}
module.exports = {
  generateLoginToken,
  getClientIp,
  generateRefreshToken,
};
