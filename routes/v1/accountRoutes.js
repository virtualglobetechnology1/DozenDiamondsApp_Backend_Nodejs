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
  refreshNav,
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

accountRouter.get(
  "/user/:id/account-cash-details/fetch",
  checkCurrentTradingMode,
  getUserAccountCashDetails
);
accountRouter.get(
  "/user/:id/account-details/fetch",
  checkCurrentTradingMode,
  getUserAccountDetails
);
accountRouter.post(
  "/user/:id/account/addfunds",
  validateAddFunds,
  checkCurrentTradingMode,
  addFundToUserAccount
);
accountRouter.delete(
  "/user/:id/account/reset",
  checkCurrentTradingMode,
  resetUserAccountData
);
accountRouter.delete(
  "/user/:id/account/reset-retain-ladder",
  checkCurrentTradingMode,
  resetWithRetainLadder
);

accountRouter.post(
  "/user/:id/refresh-nav",
  checkCurrentTradingMode,
  refreshNav
);
accountRouter.post("/user/:id/account/block", (req, res) => {
  blockingAccount(req, res, genericWs);
});

module.exports = accountRouter;
