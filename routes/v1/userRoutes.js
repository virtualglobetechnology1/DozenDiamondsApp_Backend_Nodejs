const express = require("express");
const userRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");

const {
  fetchAllOpenOrder,
} = require("../../controllers/order/orderController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  changeCountry,
  fetchCurrentSelectedCountry,
} = require("../../controllers/user/userController");
const { validateCountry } = require("../../middleware/validate");
const userRoute = express.Router();
const jwt = require("jsonwebtoken");

const { rateLimit } = require("express-rate-limit");
//validator
const {
  resetPassValidator,
  forgetPassWordValidator,
} = require("../../validation/forgetPasswordValidation");

const {
  userLogin,
  registerUser,
  generateMpin,
  validateMpin,
} = require("../../controllers/user/loginController");
const {
  getAmountAllocationStock,
  getUserRemainingAmount,
  reviewPurchaseStock,
  updateStockAllowcatedAmount,
} = require("../../controllers/user/userController");

const {
  forgetPassword,
  resetPassword,
  emailVerify,
} = require("../../controllers/user/forgotPassword");

const { generateToken } = require("../../auth/jwtJweEncryption");
const { validateTradingIsEnable } = require("../../middleware/validate");

const logInLimiter = rateLimit({
  windowMs: 2 * 60 * 1000,
  limit: 5,
});
const emailLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  limit: 3,
});
/**
 * @swagger
 * /user/generateToken:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Generate Token
 *     description:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               // Define your request body properties here
 *             example:
 *               clientID:"xxxxx",
 *               secretKey:"xx23xpxx"
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             example:
 *               message: 'Congratulations! Token is generated successful.'
 *               status: true
 *               token: "eyJhbGciOiJIUzUxMiIsInR5cCI6IkpXVCJ9.eyJ0aW1lIjoiVHVlIEZlYiAwNiAyMDI0IDE3OjU5OjM3IEdNVCswNTMwIChJbmRpYSBTdGFuZGFyZCBUaW1lKSIsImlhdCI6MTcwNzIyMjU3NywiZXhwIjoxNzA3MjI1NTc3fQ.Y3v6iLua_H5ZywvDH9gJd6PsKIj_qGDc81rY_RP2TZlmSnFVCqJFF7xp3Adptyy4wA53JL-lEg8J7q0I3yW8UA"
 */
userRoute.post("/generateToken", async (req, res) => {
  // Validate User Here
  // Then generate JWT Token
  let clientID = req.body.clientID;
  let secretKey = req.body.secretKey;
  // console.log("clientID", clientID)
  // console.log("secretKey", secretKey)
  if (
    clientID == process.env.CLIENT_ID &&
    secretKey == process.env.JWT_SECRET_KEY
  ) {
    let jwtSecretKey = process.env.JWT_SECRET_KEY;
    let data = {
      time: Date(),
      // userId: 12,
    };
    let expireTimePeriod = {
      expiresIn: "3000s",
      algorithm: "HS512",
    };
    const token = jwt.sign(data, jwtSecretKey, expireTimePeriod);
    return res.status(200).send({ status: true, token: token });
    // res.send(token);
  } else {
    return res.status(200).send({
      error: true,
      message: "Invalid client id & secret key has been found !",
    });
  }
});

/**
 * @swagger
 * /user/register:
 *   post:
 *     summary: Socket Api
 *     description: Get an socket response from the server
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             example:
 *               message: 'Example data'
 */
userRoute.post("/register", logInLimiter, auth, registerUser);

userRoute.post("/login", logInLimiter, auth, userLogin);
// userRoute.post("/update", auth, userUpdate);
// userRoute.post('/alluser', auth, getAllUser);
// userRoute.post('/userbyid', auth, userById);

userRoute.post("/generateMpin", auth, generateMpin);
userRoute.post("/validateMpin", auth, validateMpin);

//forget password

userRoute.post(
  "/forgetpassword",
  emailLimiter,
  auth,
  forgetPassWordValidator,
  forgetPassword
);
userRoute.patch(
  "/resetpassword/:token",
  emailLimiter,
  auth,
  resetPassValidator,
  resetPassword
);

//verify email
userRoute.patch("/emailverify/:token", emailLimiter, auth, emailVerify);

//resend otp
userRoute.post("/resendotp", emailLimiter, auth, forgetPassword);
//user settings

/**
 * @swagger
 * /user/:id/get-selected-stocks-with-ladders:
 *   get:
 *     tags:
 *       - Stock Draft
 *     summary: Get Stock list with ladder.
 *     description: Receive a successful response if the server is up and running.
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               // Define your request body properties here
 *
 *     responses:
 *       200:
 *         description: Successful response.
 *         content:
 *           application/json:
 *             example:
 *               message: 'Success'
 *               status: true
 */

// userRoute.delete("/:id/delete-user", auth, deleteUserAccount);

userRoute.get("/jwt-test", generateToken);
//Gajbhiye

// const { updateLadderParameters } = require("../../controllers/v1/ladder/ladderMethods");

// orderRouter.post("/user/:id/ladder/add", auth, isAuthenticated, validateCreateLadderdata, isUserStockInSelectedStockList, isDublicateLadder, createLadder)
userRouter.post(
  "/user/:id/toggle-country",
  auth,
  isAuthenticated,
  validateCountry,
  changeCountry
);
userRouter.get(
  "/user/:id/country/fetch",
  auth,
  isAuthenticated,
  fetchCurrentSelectedCountry
);
// userRouter.delete(
//   "/user/:id/delete-account",
//   auth,
//   isAuthenticated,
//   deleteAccountAndBackup
// );
// orderRouter.patch("/user/:id/ladder/update", auth, isAuthenticated, validateUpdateLadder, updateLadder)
// orderRouter.patch("/user/:id/ladder/update-status", auth, isAuthenticated, validateUpdateLadStatus, updateLadderImplementationStatus)
// orderRouter.delete("/user/:id/ladder/delete", auth, isAuthenticated, softDeleteLadderApi)

//start all active ladders

// orderRouter.patch("/user/:id/ladder/start-stop-trading", auth, isAuthenticated, handleLadderStartStopStatus)
module.exports = userRouter;
