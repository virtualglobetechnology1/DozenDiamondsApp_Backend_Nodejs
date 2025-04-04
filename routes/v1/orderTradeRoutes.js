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

orderTradeRouter.use(
  "/user/:id/",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode
);

orderTradeRouter.get(
  "/user/:id/order-trade/fetch-all",
  fetAllDataFromOrderTradesTbl
);

orderTradeRouter.get(
  "/user/:id/closed-order-trade/fetch-all",
  fetchAllClosedOrderTrades
);

module.exports = orderTradeRouter;
