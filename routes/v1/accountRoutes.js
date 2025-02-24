const express = require("express");
const accountRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const {
  validateCreateLadderdata,
  isUserStockInSelectedStockList,
  isDublicateLadder,
  validateUpdateLadder,
  validateUpdateLadStatus,
  validateAddFunds,
} = require("../../middleware/validate");
const {
  totalCashForActiveLadders,
  addFundToUserAccount,
} = require("../../controllers/user/userAccountController");
const {
  getTotalCashAvailableForActiveLaddersApi,
  getUserAccountCashDetails,
  getUserAccountDetails,
} = require("../../controllers/account/accountController");
const {
  resetUserAccountData,
  checkCurrentSimulationMode,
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
// const { createLadder, getImplementedLadders, updateLadder, updateLadderImplementationStatus, softDeleteLadderApi, handleLadderStartStopStatus } = require("../../controllers/v1/ladder/ladderController");
// const { updateLadderParameters } = require("../../controllers/v1/ladder/ladderMethods");

// accountRouter.get("/user/:id/account-cash-details/fetch", auth, isAuthenticated, getUserAccountDetailsApi)
accountRouter.get(
  "/user/:id/account-cash-details/fetch",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getUserAccountCashDetails
);
accountRouter.get(
  "/user/:id/account-details/fetch",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getUserAccountDetails
);
accountRouter.post(
  "/user/:id/account/addfunds",
  auth,
  isAuthenticated,
  validateAddFunds,
  checkCurrentTradingMode,
  addFundToUserAccount
);
accountRouter.delete(
  "/user/:id/account/reset",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  resetUserAccountData
);
accountRouter.delete(
  "/user/:id/account/reset-retain-ladder",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  resetWithRetainLadder
);
accountRouter.post("/user/:id/account/block", (req, res) => {
  // console.log("WebSocket server status:", genericWs);
  // console.log("WebSocket server hello:", hello);
  blockingAccount(req, res, genericWs);
});

module.exports = accountRouter;
