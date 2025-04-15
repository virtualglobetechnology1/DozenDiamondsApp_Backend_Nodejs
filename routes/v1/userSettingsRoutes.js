const express = require("express");
const userSettingRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const {
  validateToggleTradingMode,
} = require("../../validation/tradingModeValidation");

const { toggleTradingMode, authenicationCSDLNSDL, getAuthenicationCSDLNSDL } = require("../../controllers/user/userSettingController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");


userSettingRouter.put("/user/:id/settings/switch-trading-mode", auth, isAuthenticated, validateToggleTradingMode, toggleTradingMode);

userSettingRouter.post("/user/:id/settings/CSDL-NSDL-authenication", auth,isAuthenticated,checkCurrentTradingMode,authenicationCSDLNSDL);

userSettingRouter.get("/user/:id/settings/fetchCSDL-NSDL-authenication", auth,isAuthenticated,getAuthenicationCSDLNSDL);
// tradeRouter.get("/ticker/sector-list", auth, searchSectorSymbolList)

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = userSettingRouter


module.exports = userSettingRouter;
