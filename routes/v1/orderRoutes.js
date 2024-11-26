const express = require("express");
const orderRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { validateCreateLadderdata, isUserStockInSelectedStockList, isDublicateLadder, validateUpdateLadder, validateUpdateLadStatus, validateTradingIsEnable } = require("../../middleware/validate");
const { fetchAllOpenOrder, fetchAllClosedOrder, fetchAllCanceledOrder, downloadOrdersCsv, fetchAllClosedOrders, createPartialOrder } = require("../../controllers/order/orderController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
// const { updateLadderParameters } = require("../../controllers/v1/ladder/ladderMethods");


// orderRouter.post("/user/:id/ladder/add", auth, isAuthenticated, validateCreateLadderdata, isUserStockInSelectedStockList, isDublicateLadder, createLadder)
orderRouter.get("/user/:id/order/fetch-all", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, fetchAllOpenOrder)
orderRouter.get("/user/:id/closed-order/fetch-all", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, fetchAllClosedOrder)
orderRouter.get("/user/:id/canceled-order/fetch-all", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, fetchAllCanceledOrder)
orderRouter.post("/user/:id/order/partial-order", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, createPartialOrder)
// orderRouter.patch("/user/:id/ladder/update", auth, isAuthenticated, validateUpdateLadder, updateLadder)
// orderRouter.patch("/user/:id/ladder/update-status", auth, isAuthenticated, validateUpdateLadStatus, updateLadderImplementationStatus)
// orderRouter.delete("/user/:id/ladder/delete", auth, isAuthenticated, softDeleteLadderApi)

//download order csv
orderRouter.get("/user/:id/order/downloadCsv", auth, isAuthenticated, downloadOrdersCsv)

// orderRouter.patch("/user/:id/ladder/start-stop-trading", auth, isAuthenticated, handleLadderStartStopStatus)
module.exports = orderRouter


