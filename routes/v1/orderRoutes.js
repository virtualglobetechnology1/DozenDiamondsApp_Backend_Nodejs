const express = require("express");
const orderRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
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
} = require("../../controllers/order/orderController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");

orderRouter.use(
  "/user/:id/",
  auth,
  isAuthenticated,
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
orderRouter.post(
  "/user/:id/order/downloadExecutedOrderCsv",
  auth,
  checkCurrentTradingMode,
  downloadExecutedOrderCSV
);
orderRouter.post(
  "/user/:id/order/downloadAllOrderCSV",
  auth,
  checkCurrentTradingMode,
  downloadAllOrderCSV
);
// orderRouter.patch("/user/:id/ladder/update", auth, isAuthenticated, validateUpdateLadder, updateLadder)
// orderRouter.patch("/user/:id/ladder/update-status", auth, isAuthenticated, validateUpdateLadStatus, updateLadderImplementationStatus)
// orderRouter.delete("/user/:id/ladder/delete", auth, isAuthenticated, softDeleteLadderApi)

module.exports = orderRouter;
