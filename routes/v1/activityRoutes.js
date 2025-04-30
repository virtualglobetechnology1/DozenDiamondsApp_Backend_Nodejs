const express = require("express");
const activityRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { fetchAllActivityList,downloadActivityCsv, getActivityByDate } = require("../../controllers/activity/activityController");
const { validateTradingIsEnable } = require("../../middleware/validate");


activityRouter.get("/user/:id/activity/fetch-all", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, fetchAllActivityList)
activityRouter.get("/user/:id/activity/downloadActivityCsv", auth, checkCurrentTradingMode ,downloadActivityCsv);
activityRouter.get("/user/:id/activity/getActivityByDate", auth, checkCurrentTradingMode ,getActivityByDate);

module.exports = activityRouter