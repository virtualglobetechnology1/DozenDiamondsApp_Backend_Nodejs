const jwt = require("jsonwebtoken");
const { getClientIp } = require("../util/token");
const { dd_registrations } = require("../util/associations");
const { default: Redis } = require("ioredis");

const { redisOptions } = require("../util/redisConfig");

const redis = new Redis(redisOptions);

const verifyUserToken = async (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({
      status: false,
      message: "Access token is missing",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
    const userId = decoded?.reg_id;
    const currentIp = getClientIp(req);

    //  if (decoded.ip !== currentIp) {
    // const ipStored = await redis.llen(userId);

    // if (ipStored >= 3) {
    //   return res.status(403).json({
    //     status: false,
    //     message: "IP address mismatch",
    //   });
    // }

    //       // await redis.rpush(userId, currentIp);
    //     }

    const user = await dd_registrations.findOne({
      where: {
        reg_id: userId,
      },
    });   
    if (!user) {
      return res.status(403).json({
        status: false,
        message: "User should found, because of invalid token"
      })
    }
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

const verifyAdminToken = async (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({
      status: false,
      message: "Access token is missing",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
    const userId = decoded?.reg_id;

   
    const user = await dd_registrations.findOne({
      where: {
        reg_id: userId,
      },
      raw: true
    });
    console.log("here is the user: ",user);
    if (!user) {
      return res.status(403).json({
        status: false,
        message: "User should found, because of invalid token"
      })
    }
     if(user.reg_user_role != "ADMIN"){
      return res.status(403).json({
        status: false,
        message: "Role not valid of the user"
      });
    
    }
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
}
module.exports = {
  verifyUserToken,
  verifyAdminToken
};
