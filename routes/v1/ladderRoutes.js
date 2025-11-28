const express = require("express");
const ladderRouter = express.Router();
const { isAuthenticated } = require("../../controllers/authentication");
const {
  validateCreateLadderdata,
  isUserStockInSelectedStockList,
  isDuplicateLadder,
  validateUpdateLadder,
  validateUpdateAllLadderStatus,
  validateUpdateLadStatus,
  validateTradingIsEnable,
} = require("../../middleware/validate");
const {
  createLadder,
  getLadderdefinition,
  getImplementedLadders,
  updateLadder,
  updateLadderImplementationStatus,
  updateLadderImplementationAllLadderStatus,
  softDeleteLadderApi,
  handleLadderStartStopStatus,
  fetchLadderCreationTickers,
  saveLadderDefinition,
  implementTheLadder,
  validateCash,
  updateAccountAndLadderCash,
  mergeLadders,
  moveFundsToLadder,
  makeCashEmpty,
  updateLadderTargetPrice,
  updateLadderStepSize,
  updateLadderOrderSize,
  putCashEmptyLadder,
  downloadLadderCsv,
  getIndividualLadderDetails,
  resetLadder,
  getImplementedLaddersPostMethod,
  recreateLadderForAllUser,
  recreateLadderForIndividualUser,
  reorderSelectedStocks
} = require("../../controllers/ladder/ladderController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  addFomoCash,
  withdrawFomoCash,
} = require("../../controllers/ladder/ladderHighLevelFunctions");
const {
  dd_ticker_with_ladder,
} = require("../../models/tickerWithLadder/tickerWithLadderModel");
const {
  successResponse,
} = require("../../controllers/errorhandler/responseHandler");
const ladder = require("../../validation/ladder");
const {
  isBrokerHasEnoughCashProvideToUser,
  isUserBrokerAccountLogin,
} = require("../../controllers/ladder/ladderMethods");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");
const { restoreLadder, reconcileLadder, refreshLadder } = require("../../controllers/ladder/3Rladder");
// const { modifyLadder } = require("../../controllers/ladder/ladderMethods");

ladderRouter.post(
  "/user/:id/ladder/create",
  validateTradingIsEnable,
  validateCreateLadderdata,
  checkCurrentTradingMode,
  isUserStockInSelectedStockList,
  isDuplicateLadder,
  saveLadderDefinition,
  validateCash,
  implementTheLadder,
  updateAccountAndLadderCash
);
ladderRouter.post(
  "/user/:id/ladder/merge",
  checkCurrentTradingMode,
  mergeLadders
);

ladderRouter.post(
  "/user/:id/ladder-implementation/fetch",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  getImplementedLaddersPostMethod
);

ladderRouter.get(
  "/user/:id/ladder-implementation/fetch",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  getImplementedLadders
);
ladderRouter.get(
  "/user/:id/ladder-definition/fetch",
  validateTradingIsEnable,
  getLadderdefinition
);
ladderRouter.get(
  "/user/:id/ladder-creation-ticker/fetch",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchLadderCreationTickers
);
ladderRouter.post(
  "/user/:id/ladder/reorder-selected-stocks",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  reorderSelectedStocks
)
ladderRouter.patch(
  "/user/:id/ladder/update",
  validateTradingIsEnable,
  validateUpdateLadder,
  updateLadder
);
ladderRouter.patch(
  "/user/:id/ladder-implementation/update-status/all-ladders",
  validateTradingIsEnable,
  validateUpdateAllLadderStatus,
  checkCurrentTradingMode,
  isUserBrokerAccountLogin,
  updateLadderImplementationAllLadderStatus
);
ladderRouter.patch(
  "/user/:id/ladder-implementation/update-status",
  validateTradingIsEnable,
  validateUpdateLadStatus,
  checkCurrentTradingMode,
  isUserBrokerAccountLogin,
  updateLadderImplementationStatus
);
ladderRouter.delete(
  "/user/:id/ladder/delete",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  softDeleteLadderApi
);

//start all active ladders

ladderRouter.patch(
  "/user/:id/ladder/start-stop-trading",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  isUserBrokerAccountLogin,
  handleLadderStartStopStatus
);

ladderRouter.patch(
  "/user/:id/ladder/update/move-funds-to-ladder",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  moveFundsToLadder
);

ladderRouter.patch(
  "/user/:id/ladder/update/make-cash-empty",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  makeCashEmpty
);
ladderRouter.patch(
  "/user/:id/ladder/update/put-cash-empty-ladder",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  putCashEmptyLadder
);
ladderRouter.post("/user/:id/ladder/add-cash", addFomoCash);

ladderRouter.post("/user/:id/ladder/withdraw-cash", withdrawFomoCash);

ladderRouter.patch(
  "/user/:id/ladder/update/ladder-target-price",
  checkCurrentTradingMode,
  updateLadderTargetPrice
);

ladderRouter.patch(
  "/user/:id/ladder/update/ladder-orderSize",
  checkCurrentTradingMode,
  updateLadderOrderSize
);

ladderRouter.patch(
  "/user/:id/ladder/update/ladder-stepSize",
  checkCurrentTradingMode,
  updateLadderStepSize
);

ladderRouter.get(
  "/user/:id/ladder/downloadCsv",
  checkCurrentTradingMode,
  downloadLadderCsv
);

ladderRouter.post(
  "/user/:id/ladder/restore-ladder",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  restoreLadder
);

ladderRouter.post(
  "/user/:id/ladder/reconcile-ladder", 
  validateTradingIsEnable,
  checkCurrentTradingMode,
  reconcileLadder
);

ladderRouter.post(
  "/user/:id/ladder/refresh-ladder", 
  validateTradingIsEnable,
  checkCurrentTradingMode,
  refreshLadder
);

ladderRouter.get("/ticker-with-ladder/fetch", async (req, res) => {
  try {
    const tickerList = await dd_ticker_with_ladder.findAll({
      attributes: [
        "id",
        "ladder_ticker_id",
        "ladder_ticker_name",
        "price",
        "ladder_count",
        "created_at",
        "updated_at",
        "watchlist_count",
        "selected_ticker_count",
      ],
      order: [["created_at", "DESC"]],
      raw: true, // Sort by newest first
    });

    // console.log('Fetched Ticker List:', tickerList);
    return successResponse(res, 200, "Suceess", tickerList);
  } catch (error) {
    console.error("Error in fetchAllTickerWithLadderList:", error);
    throw error;
  }
});
ladderRouter.post("/user/:id/get-ladder-details", getIndividualLadderDetails);

ladderRouter.post("/user/:id/ladder/reset-ladder", resetLadder);
ladderRouter.post("/user/:id/ladder/recreate-ladder", recreateLadderForIndividualUser);
ladderRouter.post("/user/:id/ladder/recreate-all-user-ladder", recreateLadderForAllUser);
module.exports = ladderRouter;
