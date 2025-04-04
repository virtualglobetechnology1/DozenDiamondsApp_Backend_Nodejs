const express = require("express");
const recentRunRouter = express.Router();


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
