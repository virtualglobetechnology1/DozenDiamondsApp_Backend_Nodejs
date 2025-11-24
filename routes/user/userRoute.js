const express = require("express");
const userRoute = express.Router();
const auth = require("../../auth");
const { rateLimit } = require("express-rate-limit");
const {
  resetPassValidator,
  forgetPassWordValidator,
} = require("../../validation/forgetPasswordValidation");

const {
  userLogin,
  registerUser,
  generateMpin,
  validateMpin,
  googleAuthenication,
  handleGoogleAuthentication,
  registerWebUser,
  loginWebUser,
  handleAppleAuthenication,
} = require("../../controllers/user/loginController");

const {
  forgetPassword,
  resetPassword,
  emailVerify,
  optForResetPassword,
  resetPasswordNew,
  accountDelete,
  smsVerify,
  smsV,
} = require("../../controllers/user/forgotPassword");

const {
  generateToken,
  generateWebToken,
  refreshAccessToken
} = require("../../auth/jwtJweEncryption");

const {
  getComponentStatus,
  getUserConfig,
} = require("../../controllers/componentStatus/component");
const {
  AddQuestions,
  getQuestions,
  addUserQuestionResponse,
  getUserResponse,
  deleteQuestions,
  validateWebinarOtp,
  addWebinarOtp,
  removeWebinarOtp,
  getWebinarOtp,
} = require("../../controllers/user/webinarQuestion");
const verifyWebToken = require("../../controllers/web/webToken");
const {
  getBrokerList,
} = require("../../controllers/brokerAgent/brokerAgentController");

const logInLimiter = rateLimit({
  windowMs: 2 * 60 * 1000,
  limit: 5,
});
const emailLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  limit: 3,
});

userRoute.post("/generateToken", generateToken);

userRoute.post("/refresh-token", refreshAccessToken);

userRoute.post("/generateWebToken", generateWebToken);

userRoute.post("/register", logInLimiter, auth, registerUser);

userRoute.post("/web-register", logInLimiter, verifyWebToken, registerWebUser);

userRoute.post("/login", logInLimiter, auth, userLogin);

userRoute.post("/web-login", logInLimiter, verifyWebToken, loginWebUser);

userRoute.post("/auth/google", auth, handleGoogleAuthentication);

userRoute.post("/auth/apple" , auth , handleAppleAuthenication );

userRoute.post("/generateMpin", auth, generateMpin);

userRoute.post("/validateMpin", auth, validateMpin);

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

userRoute.patch("/emailverify/:token", emailLimiter, auth, emailVerify);

userRoute.post("/resendotp", emailLimiter, auth, forgetPassword);

userRoute.post("/:id/phoneverify", auth ,smsVerify)

userRoute.post("/:id/Sendsms" , auth,smsV)

userRoute.post("/auth/apple" , auth , handleAppleAuthenication );

userRoute.get("/jwt-test", generateToken);

userRoute.get("/:id/getUserConfig", auth, getUserConfig);

userRoute.get("/:id/check-csv-status", auth, getComponentStatus);

userRoute.put("/:id/update-account-status", auth, accountDelete);

userRoute.post("/questions", auth, AddQuestions);

userRoute.get("/getQuestions", auth, getQuestions);

userRoute.post("/:id/responseQuestions", auth, addUserQuestionResponse);

userRoute.get("/:id/getUserResponse", auth, getUserResponse);

userRoute.post("/:id/deleteQuestions", auth, deleteQuestions);

userRoute.get("/:id/brokerList", auth, getBrokerList);

userRoute.post("/addWebinarOtp", addWebinarOtp);
userRoute.delete("/removeWebinarOtp", removeWebinarOtp);
userRoute.post("/getWebinarOtp", getWebinarOtp);
userRoute.post("/validateWebinarOtp", validateWebinarOtp);
module.exports = { userRoute };
