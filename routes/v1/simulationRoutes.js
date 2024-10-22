const express = require("express");
const simulationRoutes = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { simualteTickerPrice } = require("../../controllers/ladder/ladderSimulationController");
const { fetchAllActiveSimulationTickers } = require("../../controllers/ladder/ladderController");
const { validateTradingIsEnable } = require("../../middleware/validate");

simulationRoutes.post("/user/:id/simulate-stock/price", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, simualteTickerPrice)
simulationRoutes.get("/user/:id/active-simulator-tickers/fetch", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, fetchAllActiveSimulationTickers)
// tradeRouter.get("/ticker/sector-list", auth, searchSectorSymbolList)

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = simulationRoutes