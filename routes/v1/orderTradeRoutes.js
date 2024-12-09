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
// const { updateLadderParameters } = require("../../controllers/v1/ladder/ladderMethods");

orderTradeRouter.use(
  "/user/:id/",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode
);

// orderRouter.post("/user/:id/ladder/add", auth, isAuthenticated, validateCreateLadderdata, isUserStockInSelectedStockList, isDublicateLadder, createLadder)
orderTradeRouter.get(
  "/user/:id/order-trade/fetch-all",
  fetAllDataFromOrderTradesTbl
);
orderTradeRouter.get(
  "/user/:id/closed-order-trade/fetch-all",
  fetchAllClosedOrderTrades
);
// orderRouter.patch("/user/:id/ladder/update", auth, isAuthenticated, validateUpdateLadder, updateLadder)
// orderRouter.patch("/user/:id/ladder/update-status", auth, isAuthenticated, validateUpdateLadStatus, updateLadderImplementationStatus)
// orderRouter.delete("/user/:id/ladder/delete", auth, isAuthenticated, softDeleteLadderApi)

//start all active ladders

// orderRouter.patch("/user/:id/ladder/start-stop-trading", auth, isAuthenticated, handleLadderStartStopStatus)
module.exports = orderTradeRouter;
