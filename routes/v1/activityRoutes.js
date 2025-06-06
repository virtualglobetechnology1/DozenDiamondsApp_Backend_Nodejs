const express = require("express");
const activityRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  fetchAllActivityList,
  downloadActivityCsv,
  getActivityByDate,
} = require("../../controllers/activity/activityController");
const { validateTradingIsEnable } = require("../../middleware/validate");

activityRouter.use(
  "/user/:id/activity",
  validateTradingIsEnable,
  checkCurrentTradingMode
);
activityRouter.get("/user/:id/activity/fetch-all", fetchAllActivityList);
activityRouter.get(
  "/user/:id/activity/downloadActivityCsv",
  downloadActivityCsv
);
activityRouter.get("/user/:id/activity/getActivityByDate", getActivityByDate);

module.exports = activityRouter;
