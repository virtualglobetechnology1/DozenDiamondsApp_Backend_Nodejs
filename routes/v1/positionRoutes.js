const express = require("express");
const positionRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  fetchAllOpenPositions, closePosition,
  downloadPositionCsv,
  ClosePositions
} = require("../../controllers/position/positionController");
const { validateTradingIsEnable } = require("../../middleware/validate");

positionRouter.get(
  "/user/:id/open-positions/fetch-all",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchAllOpenPositions
);

positionRouter.post("/user/:id/position/close", auth, isAuthenticated, ClosePositions)
// tradeRouter.get("/ticker/sector-list", auth, searchSectorSymbolList)
positionRouter.get("/user/:id/position/downloadCsv", auth, isAuthenticated,checkCurrentTradingMode, downloadPositionCsv)

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = positionRouter;
