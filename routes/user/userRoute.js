const express = require("express");
const userRoute = express.Router();
const auth = require("../../auth");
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
  forgetPassword,
  resetPassword,
  emailVerify,
  optForResetPassword,
  resetPasswordNew,
} = require("../../controllers/user/forgotPassword");

const { generateToken } = require("../../auth/jwtJweEncryption");

const {
  getComponentStatus,
} = require("../../controllers/componentStatus/component");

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
userRoute.post("/generateToken", generateToken);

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
userRoute.post(
  "/verifyOtpForResetPassword",
  emailLimiter,
  auth,
  optForResetPassword
);

userRoute.post("/resetPassword", emailLimiter, auth, resetPasswordNew);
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

userRoute.get("/jwt-test", generateToken);
userRoute.get("/:id/check-csv-status", auth, getComponentStatus);
module.exports = { userRoute };
//Gajbhiye
