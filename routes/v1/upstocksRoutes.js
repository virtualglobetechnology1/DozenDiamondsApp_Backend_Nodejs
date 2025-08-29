const express = require("express");
const upstocksRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  upstoxLogin,
  upstoxFetchMarket,
  upstoxHolding,
  upstoxShortPositions,
  upstoxConvertPosition,
  getAccessToken,
} = require("../../controllers/brokerApis/upstocksApis/upstocksApiController");


// upstocksRouter.use(
//   "/user/:id/",
//   auth,
//   isAuthenticated,
//   checkCurrentTradingMode
// );

upstocksRouter.post("/user/:id/upstox/login", upstoxLogin);

upstocksRouter.get("/upstox/callback" ,getAccessToken)
upstocksRouter.post("/user/:id/upstox/fetch-market-price", upstoxFetchMarket);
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
