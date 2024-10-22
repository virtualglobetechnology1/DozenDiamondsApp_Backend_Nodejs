const express = require("express");

const openOrderRouter = express.Router();

const auth = require("../../auth");

//const validate= require("../../validation/stockOrderValidation")
const {
  placeInitialBuyOrder,
} = require("../../controllers/openOrder/openOrderController");
const {
  getAllOpenOrders,
  deleteAllOpenOrders,
  downloadOpenOrdersCsv,
} = require("../../controllers/openOrder/openOrderController");
const {
  closeOrdersGeneratedByReplicateTrade,
} = require("../../controllers/openOrder/closeOrders");
const {
  createManualBuyOrder,
  createManualSellOrder,
} = require("../../controllers/openOrder/manualOrderConntroller");
const {
  manualSellOrdderValidations,
  manualBuyOrdderValidations,
} = require("../../validation/manualOrderValidations");
openOrderRouter.get("/user/:id/ladder/openorder", getAllOpenOrders);
openOrderRouter.get(
  "/user/:id/ladder/openorder/downloadCsv",
  downloadOpenOrdersCsv
);
openOrderRouter.delete("/user/:id/ladder/openorder", deleteAllOpenOrders);

//close orders
openOrderRouter.post(
  "/user/:id/ladder/openorder/close",
  closeOrdersGeneratedByReplicateTrade
);

//manual orders
openOrderRouter.post(
  "/user/:id/ladder/openorder/manual-buy",
  auth,
  manualBuyOrdderValidations,
  createManualBuyOrder
);
openOrderRouter.post(
  "/user/:id/ladder/openorder/manual-sell",
  auth,
  manualSellOrdderValidations,
  createManualSellOrder
);

openOrderRouter.put("/user/:id/place-buy-order", auth, placeInitialBuyOrder);

module.exports = { openOrderRouter };
