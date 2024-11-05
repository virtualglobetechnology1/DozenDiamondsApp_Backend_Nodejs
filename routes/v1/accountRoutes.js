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
// const { createLadder, getImplementedLadders, updateLadder, updateLadderImplementationStatus, softDeleteLadderApi, handleLadderStartStopStatus } = require("../../controllers/v1/ladder/ladderController");
// const { updateLadderParameters } = require("../../controllers/v1/ladder/ladderMethods");

accountRouter.use("/user/:id/", auth, isAuthenticated);

// accountRouter.get("/user/:id/account-cash-details/fetch", auth, isAuthenticated, getUserAccountDetailsApi)
accountRouter.get(
  "/user/:id/account-cash-details/fetch",
  getUserAccountCashDetails
);
accountRouter.get("/user/:id/account-details/fetch", getUserAccountDetails);
accountRouter.post(
  "/user/:id/account/addfunds",
  validateAddFunds,
  checkCurrentTradingMode,
  addFundToUserAccount
);
accountRouter.delete("/user/:id/account/reset", resetUserAccountData);

module.exports = accountRouter;
