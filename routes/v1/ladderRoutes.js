const express = require("express");
const ladderRouter = express.Router();
const auth = require("../../auth");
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
  makeCashEmpty
} = require("../../controllers/ladder/ladderController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  addFomoCash,
  withdrawFomoCash,
} = require("../../controllers/ladder/ladderHighLevelFunctions");
// const { modifyLadder } = require("../../controllers/ladder/ladderMethods");

// const { updateLadderParameters } = require("../../controllers/v1/ladder/ladderMethods");

ladderRouter.use("/user/:id/", auth, isAuthenticated);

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
ladderRouter.post("/user/:id/ladder/merge", mergeLadders);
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
ladderRouter.patch(
  "/user/:id/ladder/update",
  validateTradingIsEnable,
  validateUpdateLadder,
  updateLadder
);
ladderRouter.patch(
  "/user/:id/ladder-implementation/update-status",
  validateTradingIsEnable,
  validateUpdateLadStatus,
  checkCurrentTradingMode,
  updateLadderImplementationStatus
);
ladderRouter.patch(
  "/user/:id/ladder-implementation/update-status/all-ladders",
  validateTradingIsEnable,
  validateUpdateAllLadderStatus,
  checkCurrentTradingMode,
  updateLadderImplementationAllLadderStatus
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
  handleLadderStartStopStatus
);

ladderRouter.patch(
  "/user/:id/ladder/update/move-funds-to-ladder",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  moveFundsToLadder
);

ladderRouter.patch(
  "/user/:id/ladder/update/make-cash-empty",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  makeCashEmpty
);
module.exports = ladderRouter;
