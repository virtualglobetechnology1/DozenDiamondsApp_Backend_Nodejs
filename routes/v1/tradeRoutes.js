const express = require("express");
const tradeRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  fetchAllUnsettledTrades,
  replicateTradeController,
  reduceTradeController,
  downloadTradeCsv,
  fetchAllUnsettledTradesPostMethod,
} = require("../../controllers/trade/tradeController");
const { validateTradingIsEnable } = require("../../middleware/validate");

tradeRouter.use(
  "/user/:id/trade",
  validateTradingIsEnable,
  checkCurrentTradingMode
);

tradeRouter.post("/user/:id/trade/replicate", replicateTradeController);
tradeRouter.post("/user/:id/trade/reduce", reduceTradeController);
tradeRouter.get("/user/:id/trade/downloadCsv", downloadTradeCsv);


tradeRouter.post(
  "/user/:id/unsettled-trades/fetch-all",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchAllUnsettledTradesPostMethod
);
tradeRouter.get(
  "/user/:id/unsettled-trades/fetch-all",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchAllUnsettledTrades
);
module.exports = tradeRouter;
