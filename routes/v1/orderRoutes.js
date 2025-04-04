const express = require("express");
const orderRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const {
  validateTradingIsEnable,
} = require("../../middleware/validate");
const {
  getAllOpenOrderForFrontend,
  getAllCashHoldingOpenOrderForFrontend,
  fetchAllClosedOrder,
  fetchAllCanceledOrder,
  createPartialOrder,
  downloadOrdersCsv,
} = require("../../controllers/order/orderController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");

orderRouter.use(
  "/user/:id/",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode
);

orderRouter.get("/user/:id/order/fetch-all", getAllOpenOrderForFrontend);
orderRouter.get(
  "/user/:id/cashHolding-order/fetch-all",
  getAllCashHoldingOpenOrderForFrontend
);
orderRouter.get("/user/:id/closed-order/fetch-all", fetchAllClosedOrder);
orderRouter.get("/user/:id/canceled-order/fetch-all", fetchAllCanceledOrder);
orderRouter.post(
  "/user/:id/order/partial-order",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  createPartialOrder
);
orderRouter.get(
  "/user/:id/order/downloadCsv",
  auth,
  checkCurrentTradingMode,
  downloadOrdersCsv
);

module.exports = orderRouter;
