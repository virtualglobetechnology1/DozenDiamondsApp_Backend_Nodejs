const express = require("express");
const orderRouter = express.Router();
const { validateTradingIsEnable } = require("../../middleware/validate");
const {
  getAllOpenOrderForFrontendPostMethod,
  getAllOpenOrderForFrontend,
  getAllCashHoldingOpenOrderForFrontend,
  fetchAllClosedOrder,
  fetchAllCanceledOrder,
  createPartialOrder,
  downloadOrdersCsv,
  downloadExecutedOrderCSV,
  downloadAllOrderCSV,
  cancelOpenOrder,
  cancelOrders,
} = require("../../controllers/order/orderController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { getGradedOrderList, updateGradedOrder } = require("../../controllers/gradedLogic/gradedLogicController");

orderRouter.use(
  "/user/:id/order",
  validateTradingIsEnable,
  checkCurrentTradingMode
);

orderRouter.post(
  "/user/:id/order/fetch-all",
  getAllOpenOrderForFrontendPostMethod
);

orderRouter.get("/user/:id/order/fetch-all", getAllOpenOrderForFrontend);
orderRouter.get(
  "/user/:id/cashHolding-order/fetch-all",
  getAllCashHoldingOpenOrderForFrontend
);

orderRouter.post("/user/:id/order/partial-order", createPartialOrder);
orderRouter.post("/user/:id/order/cancelOpenOrder", cancelOpenOrder);
orderRouter.get("/user/:id/order/downloadCsv", downloadOrdersCsv);
orderRouter.post(
  "/user/:id/order/downloadExecutedOrderCsv",
  downloadExecutedOrderCSV
);
orderRouter.post("/user/:id/order/downloadAllOrderCSV", downloadAllOrderCSV);

orderRouter.get(
  "/user/:id/closed-order/fetch-all",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchAllClosedOrder
);
orderRouter.get(
  "/user/:id/canceled-order/fetch-all",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchAllCanceledOrder
);

orderRouter.get(
  "/user/order/getGradedOrderList",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  getGradedOrderList
);

orderRouter.post(
  "/user/order/updateGradedOrder",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  updateGradedOrder
);

orderRouter.post(
  "/user/:id/order/cancelOrders",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  cancelOrders
);
// orderRouter.patch("/user/:id/ladder/update", auth, isAuthenticated, validateUpdateLadder, updateLadder)
// orderRouter.patch("/user/:id/ladder/update-status", auth, isAuthenticated, validateUpdateLadStatus, updateLadderImplementationStatus)
// orderRouter.delete("/user/:id/ladder/delete", auth, isAuthenticated, softDeleteLadderApi)

module.exports = orderRouter;
