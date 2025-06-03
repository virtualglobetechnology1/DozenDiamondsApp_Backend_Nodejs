const express = require("express");
const accountRouter = express.Router();
const { isAuthenticated } = require("../../controllers/authentication");
const { validateAddFunds } = require("../../middleware/validate");
const {
  addFundToUserAccount,
} = require("../../controllers/user/userAccountController");
const {
  getUserAccountCashDetails,
  getUserAccountDetails,
} = require("../../controllers/account/accountController");
const {
  resetUserAccountData,
} = require("../../controllers/reuse/reusableMethods");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  blockingAccount,
} = require("../../controllers/account/accountInspection");
const {
  genericWs,
} = require("../../controllers/websocket/webSocketInitializer");
const {
  resetWithRetainLadder,
} = require("../../controllers/resetAccount/resetAccountController");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");

accountRouter.get(
  "/user/:id/account-cash-details/fetch",
  verifyUserToken,

  isAuthenticated,

  checkCurrentTradingMode,
  getUserAccountCashDetails
);
accountRouter.get(
  "/user/:id/account-details/fetch",
  verifyUserToken,
  isAuthenticated,
  checkCurrentTradingMode,
  getUserAccountDetails
);
accountRouter.post(
  "/user/:id/account/addfunds",
  verifyUserToken,
  isAuthenticated,
  validateAddFunds,
  checkCurrentTradingMode,
  addFundToUserAccount
);
accountRouter.delete(
  "/user/:id/account/reset",
  verifyUserToken,
  isAuthenticated,
  checkCurrentTradingMode,
  resetUserAccountData
);
accountRouter.delete(
  "/user/:id/account/reset-retain-ladder",
  verifyUserToken,
  isAuthenticated,
  checkCurrentTradingMode,
  resetWithRetainLadder
);
accountRouter.post("/user/:id/account/block", (req, res) => {
  blockingAccount(req, res, genericWs);
});

module.exports = accountRouter;
