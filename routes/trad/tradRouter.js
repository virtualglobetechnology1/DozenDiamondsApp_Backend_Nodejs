const express = require("express");

const tradRouter = express.Router();

const auth = require("../../auth");
const user_executed_trad = require("../../controllers/trad/unusedTradApis");
const { createTrad } = require("../../validation/tradValidation");

const {
  getAllExeTrade,
  deleteAllTrad,
  closeTrade,
  downloadTradeCsv,
  placeInitialTradeAndOrder,
  getTradingStatus,
} = require("../../controllers/trad/exeTradeController");
// const {
//   starStopTradding,
// } = require("../../controllers/simulated-broker-apis/smartApiTradeController");
const {
  replicateTradeByGeneratingOrders,
} = require("../../controllers/trad/replicateTradeController");
const {
  reduceTradeController,
  ttlUnitAfterReduceOrReplicateOrderPlaced,
} = require("../../controllers/trad/reduceTradeController");

tradRouter.post(
  "/user/:id/ladder/order/trad",
  auth,
  createTrad,
  user_executed_trad.createExecutedTrad
);
tradRouter.get(
  "/user/:id/ladder/order/trad",
  auth,
  user_executed_trad.getAllExecutedTrad
);

//temp Trads
tradRouter.post(
  "/user/:id/ladder/order/temp/trad",
  auth,
  user_executed_trad.createTempExecutedTrad
);
tradRouter.get(
  "/user/:id/ladder/order/temp/trad",
  auth,
  user_executed_trad.getAllTempExecutedTrad
);

//trads active inactive
tradRouter.put("/user/:id/activity/trading", auth, placeInitialTradeAndOrder);
tradRouter.get("/user/:id/activity/status", auth, getTradingStatus);

//Get All Exe Trade new

tradRouter.get("/user/:id/activity/trading", auth, getAllExeTrade);
tradRouter.get(
  "/user/:id/activity/trading/downloadCsv",
  auth,
  downloadTradeCsv
);
tradRouter.delete("/user/:id/activity/trading", auth, deleteAllTrad);

//replicate trade
tradRouter.post(
  "/user/:id/trade/replicate",
  auth,
  replicateTradeByGeneratingOrders
);
//reduce trade
tradRouter.post("/user/:id/trade/reduce", auth, reduceTradeController);
//totalUnit
tradRouter.post(
  "/user/:id/trade/totalunit",
  auth,
  ttlUnitAfterReduceOrReplicateOrderPlaced
);
//close-trade
tradRouter.post("/user/:id/trade/close-trade", auth, closeTrade);

//start tradding button
// tradRouter.post("/user/:id/trade/button-start-stop", auth, starStopTradding);

module.exports = { tradRouter };
