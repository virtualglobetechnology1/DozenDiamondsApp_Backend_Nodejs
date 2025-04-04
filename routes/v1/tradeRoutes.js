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

module.exports = tradeRouter


