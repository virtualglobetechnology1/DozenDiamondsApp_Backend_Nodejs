const express = require("express");
const upstocksRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  upstoxLogin,
  upstoxFetchMarket,
  upstoxConvertPosition,
  upstoxHolding,
  upstoxShortPositions,
} = require("../../controllers/brokerApis/upstocksApis/upstocksApiController");

upstocksRouter.post(
  "/user/:id/upstox/login",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  upstoxLogin
);
upstocksRouter.post(
  "/user/:id/upstox/fetch-market-price",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  upstoxFetchMarket
);
// tradeRouter.get("/ticker/sector-list", auth, searchSectorSymbolList)

upstocksRouter.get("/user/:id/upstoxCustomerLongTermHolding", upstoxHolding);

upstocksRouter.get(
  "/user/:id/upstoxCustomerShortTermPositions",
  upstoxShortPositions
);

upstocksRouter.put(
  "/user/:id/upstoxCustomerConvertPosition",
  upstoxConvertPosition
);

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = upstocksRouter;
