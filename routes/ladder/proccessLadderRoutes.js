const express = require("express");

const proccessladderRouter = express.Router();
const auth = require("../../auth");
const {
  getProcessLadderList,
  processLadderListToUpdate,
  processLadderListToReset,
  processLadderToDeleteByClpId,
  getLadderCreationStockParametersByClpId,
  getLadderDetailsByLadId,
  replicateLadCreationProccess,
} = require("../../controllers/ladder/createLadderProcessController");
const {
  isUserIdPresentInParams,
} = require("../../validation/commonValidations");

const {
  checkLimitOrderWithPrice,
  switchToMarketPrice,
  switchToPracticeMarketPrice,
} = require("../../controllers/openOrder/openOrderController");
// const { messaging } = require("firebase-admin");
proccessladderRouter.get(
  "/user/:id/get-ladder-creation-stock-list",
  auth,
  isUserIdPresentInParams,
  getProcessLadderList
);
proccessladderRouter.post(
  "/user/:id/get-ladder-details",
  auth,
  isUserIdPresentInParams,
  getLadderDetailsByLadId
);
proccessladderRouter.put(
  "/user/:id/ladder-creation-parameter/update",
  auth,
  isUserIdPresentInParams,
  processLadderListToUpdate
);
proccessladderRouter.put(
  "/user/:id/ladder-creation-all-stock/reset",
  auth,
  isUserIdPresentInParams,
  processLadderListToReset
);
proccessladderRouter.delete(
  "/user/:id/ladder-creation-parameter/delete",
  auth,
  isUserIdPresentInParams,
  processLadderToDeleteByClpId
);
proccessladderRouter.post(
  "/user/:id/get-ladder-creation-stock-parameters",
  auth,
  isUserIdPresentInParams,
  getLadderCreationStockParametersByClpId
);
proccessladderRouter.post(
  "/user/:id/ladder-creation-parameter/replicate",
  auth,
  isUserIdPresentInParams,
  replicateLadCreationProccess
);
// proccessladderRouter.get(
//   "/checkStockVolume",

//   validateMarketVolume
// );
proccessladderRouter.get("/checkMarketWithDemoMoney", (req, res) => {
  switchToMarketPrice(
    [
      {
        subscription_mode: "1",
        exchange_type: "3",
        token: '"532540"',
        sequence_number: "19162465",
        exchange_timestamp: "1714473102000",
        last_traded_price: "382260",
        stock_current_price: "382260",
        ticker_security_code: '"532540"',
        ss_simulated_price: 3822.6,
        security_code: '"532540"',
      },
    ],
    386
  );

  return res.send({ message: "Working" });
});

module.exports = { proccessladderRouter };
