const express = require("express");
const tradeRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { fetchAllUnsettledTrades, replicateTradeController, reduceTradeController, downloadTradeCsv } = require("../../controllers/trade/tradeController");
const { validateTradingIsEnable } = require("../../middleware/validate");


tradeRouter.get("/user/:id/unsettled-trades/fetch-all", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, fetchAllUnsettledTrades)
tradeRouter.post("/user/:id/trade/replicate", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, replicateTradeController)
tradeRouter.post("/user/:id/trade/reduce", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, reduceTradeController)
tradeRouter.get("/user/:id/trade/downloadCsv",auth,isAuthenticated,checkCurrentTradingMode, downloadTradeCsv)
// / tradeRouter.get("/ticker/sector-list", auth, searchSectorSymbolList)

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = tradeRouter


