const jwt = require("jsonwebtoken");

const {
  errorResponse,
  successResponse,
  BadRequestError,
  InternalServerError,
} = require("../controllers/errorhandler/responseHandler");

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

module.exports = { generateToken, generateWebToken };
