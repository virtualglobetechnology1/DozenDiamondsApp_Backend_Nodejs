const express = require("express");
const orderTradeRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  fetAllDataFromOrderTradesTbl,
  fetchAllClosedOrderTrades,
} = require("../../controllers/orderTrade/orderTradeController");
const { validateTradingIsEnable } = require("../../middleware/validate");

orderTradeRouter.get(
  "/user/:id/order-trade/fetch-all",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetAllDataFromOrderTradesTbl
);

orderTradeRouter.get(
  "/user/:id/closed-order-trade/fetch-all",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchAllClosedOrderTrades
);

module.exports = orderTradeRouter;
