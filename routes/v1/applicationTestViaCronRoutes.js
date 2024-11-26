const express = require("express");
const applicationTestViaCronRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { fetchAllOpenPositions } = require("../../controllers/position/positionController");
const { fetchAllActivityList, downloadActivityCsv } = require("../../controllers/activity/activityController");
const { validateTradingIsEnable } = require("../../middleware/validate");


applicationTestViaCronRouter.get("/user/:id/activity/fetch-all", auth, isAuthenticated, checkCurrentTradingMode, fetchAllActivityList)
// applicationTestRouter.get("/user/:id/activity/downloadActivityCsv", auth, downloadActivityCsv);

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = applicationTestViaCronRouter