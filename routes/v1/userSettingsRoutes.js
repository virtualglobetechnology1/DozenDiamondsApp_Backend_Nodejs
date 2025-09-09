const express = require("express");
const userSettingRouter = express.Router();
const {
  validateToggleTradingMode,
} = require("../../validation/tradingModeValidation");

const {
  toggleTradingMode,
  getAuthenicationCDSLNSDL,
  authenicationCDSLNSDL,
} = require("../../controllers/user/userSettingController");
const { getActiveBrokers } = require("../../middleware/broker");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");

userSettingRouter.use("/user/settings", checkCurrentTradingMode);
userSettingRouter.put(
  "/user/settings/switch-trading-mode",
  validateToggleTradingMode,
  toggleTradingMode
);
// adding the user routes of the authentication spelling for mobile app
userSettingRouter.post(
  "/user/settings/CDSL-NSDL-authenication",
  checkCurrentTradingMode,
  getActiveBrokers,
  authenicationCDSLNSDL
);

userSettingRouter.get(
  "/user/settings/fetchCDSL-NSDL-authenication",
  getActiveBrokers,
  getAuthenicationCDSLNSDL
);

userSettingRouter.post(
  "/user/settings/CDSL-NSDL-authentication",
  checkCurrentTradingMode,
  getActiveBrokers,
  authenicationCDSLNSDL
);

userSettingRouter.get(
  "/user/settings/fetchCDSL-NSDL-authentication",
  getActiveBrokers,
  getAuthenicationCDSLNSDL
);
// tradeRouter.get("/ticker/sector-list", auth, searchSectorSymbolList)

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = userSettingRouter;
