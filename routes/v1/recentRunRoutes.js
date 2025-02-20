const express = require("express");
const recentRunRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const {
  validateCreateLadderdata,
  isUserStockInSelectedStockList,
  isDublicateLadder,
  validateUpdateLadder,
  validateUpdateLadStatus,
  validateTradingIsEnable,
} = require("../../middleware/validate");
const {
  getAllTheRecentRunOfAUser,
  revertAUserToARunId,
} = require("../../controllers/recentRun/recentRunController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");

recentRunRouter.get(
  "/user/:id/recent-run/fetch-all",
  checkCurrentTradingMode,
  getAllTheRecentRunOfAUser
);
recentRunRouter.post("/user/:id/recent-run/update",checkCurrentTradingMode, revertAUserToARunId);

module.exports = { recentRunRouter };
