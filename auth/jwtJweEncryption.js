const jwt = require("jsonwebtoken");

const {
  errorResponse,
  successResponse,
  BadRequestError,
  InternalServerError,
} = require("../controllers/errorhandler/responseHandler");
const { getClientIp } = require("../util/token");

const { default: Redis } = require("ioredis");
const { redisOptions } = require("../util/redisConfig");

const redis = new Redis(redisOptions);

const refreshAccessToken = async(req,res)=>{
  const refreshToken = req.body.refresh_token;
  const currentIp = getClientIp(req); // optional check

  if (!refreshToken) {
    return res.status(401).json({
      status: false,
      message: 'Refresh token is missing',
    });
  }

  try {
    // 1. Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET_KEY);

    // Optional: check if current IP is allowed
    const ipList = await redis.lrange(decoded.reg_id, 0, -1);
    if (!ipList.includes(currentIp)) {
      return res.status(403).json({
        status: false,
        message: 'IP address not recognized',
      });
    }

    // 2. Generate new access token
    const newAccessToken = jwt.sign(
      { reg_id: decoded.reg_id, ip: currentIp, type: "access" },
      process.env.JWT_SECRET_KEY
    );

    return res.json({
      status: true,
      accessToken: newAccessToken,
    });
  } 


  catch(err){
    errorResponse(res,err,req.url);
  }
}
const generateToken = async (req, res) => {
  try {
    let clientID = req.body.clientID;
    let secretKey = req.body.secretKey;
    if (
      clientID == process.env.CLIENT_ID &&
      secretKey == process.env.JWT_SECRET_KEY
    ) {
      let jwtSecretKey = process.env.JWT_SECRET_KEY;
      let data = {
        time: Date(),
      };
      let expireTimePeriod = {
        expiresIn: "3000s",
        algorithm: "HS512",
      };
      const token = jwt.sign(data, jwtSecretKey, expireTimePeriod);
      return successResponse(res, 200, "Token generated successfully", {
        token,
      });
    } else {
      return errorResponse(
        res,
        new BadRequestError(
          "Invalid client ID & secret key",
          400,
          "Authentication failed."
        ),
        req.url
      );
    }
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred."
      ),
      req.url
    );
  }
};

const generateWebToken = async (req, res) => {
  try {
    let clientID = req.body.clientID;
    let secretKey = req.body.secretKey;
    if (
      clientID == process.env.CLIENT_ID_WEB &&
      secretKey == process.env.JWT_SECRET_KEY_WEB
    ) {
      let jwtSecretKey = process.env.JWT_SECRET_KEY_WEB;
      let data = {
        time: Date(),
      };
      let expireTimePeriod = {
        expiresIn: "3000s",
        algorithm: "HS512",
      };
      const token = jwt.sign(data, jwtSecretKey, expireTimePeriod);
      return successResponse(res, 200, "Token generated successfully", {
        token,
      });
    } else {
      return errorResponse(
        res,
        new BadRequestError(
          "Invalid client ID & secret key",
          400,
          "Authentication failed."
        ),
        req.url
      );
    }
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred."
      ),
      req.url
    );
  }
};

module.exports = { generateToken,refreshAccessToken, generateWebToken };
