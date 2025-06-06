const jwt = require("jsonwebtoken");
const { getClientIp } = require("../util/token");
const { dd_registrations } = require("../util/associations");

const verifyUserToken = async (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({
      status: false,
      message: "Access token is missing",
    });
  }

  try {
    console.log("here is the token ", token);
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
    console.log("here is the ip user", decoded.ip);
    console.log("here is the user id", decoded.reg_id);

    const currentIp = getClientIp(req);
    console.log(currentIp);

    // if (decoded.ip !== currentIp) {
    //   return res.status(403).json({
    //     status: false,
    //     message: "IP address mismatch",
    //   });
    // }

    const user = await dd_registrations.findOne({
      where: {
        reg_id: decoded?.reg_id,
      },
    });

    req.user = user;
    req.userId = user.reg_id;
    next();
  } catch (error) {
    console.log("here is the error from the token:", error);
    return res.status(403).json({
      status: false,
      message: "Invalid or expired token",
    });
  }
};

module.exports = {
  verifyUserToken,
};
