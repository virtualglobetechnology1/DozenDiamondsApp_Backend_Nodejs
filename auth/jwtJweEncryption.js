const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const {
  errorResponse,
} = require("../controllers/errorhandler/responseHandler");

const encryptionKey = crypto.randomBytes(32);
const encryptionAlgorithm = "aes-256-cbc";

async function encryptData(data) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(encryptionAlgorithm, encryptionKey, iv);
  let encryptedData = cipher.update(data, "utf8", "hex");
  encryptedData += cipher.final("hex");
  return iv.toString("hex") + ":" + encryptedData;
}
async function encryptExpireTimePeriod(data) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(encryptionAlgorithm, encryptionKey, iv);
  let encryptedData = cipher.update(data, "utf8", "hex");
  encryptedData += cipher.final("hex");
  return iv.toString("hex") + ":" + encryptedData;
}

const generateToken = async (req, res) => {
  try {
    // const man = 2;
    // man = 12;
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
      return res.status(200).send({ status: true, token: token });
    } else {
      return res.status(200).send({
        error: true,
        message: "Invalid client id & secret key has been found !",
      });
    }
  } catch (error) {
    errorResponse(res, 500, error.message, error);
  }
};

module.exports = { generateToken };
