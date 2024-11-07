const express = require("express");
const ladderRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { validateCreateLadderdata, isUserStockInSelectedStockList, isDuplicateLadder, validateUpdateLadder, validateUpdateAllLadderStatus, validateUpdateLadStatus, validateTradingIsEnable } = require("../../middleware/validate");
const { createLadder, getLadderdefinition, getImplementedLadders, updateLadder, updateLadderImplementationStatus, updateLadderImplementationAllLadderStatus, softDeleteLadderApi, handleLadderStartStopStatus, fetchLadderCreationTickers, saveLadderDefinition, implementTheLadder, validateCash, updateAccountAndLadderCash, mergeLadders, downloadLadderCsv } = require("../../controllers/ladder/ladderController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { withdrawOrAddFundsToLadder } = require("../../controllers/ladder/ladderHighLevelFunctions");

// const { updateLadderParameters } = require("../../controllers/v1/ladder/ladderMethods");


ladderRouter.post("/user/:id/ladder/create", auth, isAuthenticated, validateTradingIsEnable, validateCreateLadderdata, checkCurrentTradingMode, isUserStockInSelectedStockList, isDuplicateLadder, saveLadderDefinition, validateCash, implementTheLadder, updateAccountAndLadderCash)
ladderRouter.post("/user/:id/ladder/merge", auth, isAuthenticated, mergeLadders)
ladderRouter.post("/user/:id/ladder/add-withdraw-cash", auth, isAuthenticated, withdrawOrAddFundsToLadder);
ladderRouter.get("/user/:id/ladder-implementation/fetch", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, getImplementedLadders)
ladderRouter.get("/user/:id/ladder-definition/fetch", auth, isAuthenticated, validateTradingIsEnable, getLadderdefinition)
ladderRouter.get("/user/:id/ladder-creation-ticker/fetch", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, fetchLadderCreationTickers);
ladderRouter.patch("/user/:id/ladder/update", auth, isAuthenticated, validateTradingIsEnable, validateUpdateLadder, updateLadder)
ladderRouter.patch("/user/:id/ladder-implementation/update-status", auth, isAuthenticated, validateTradingIsEnable, validateUpdateLadStatus, checkCurrentTradingMode, updateLadderImplementationStatus)
ladderRouter.patch("/user/:id/ladder-implementation/update-status/all-ladders", auth, isAuthenticated, validateTradingIsEnable, validateUpdateAllLadderStatus, checkCurrentTradingMode, updateLadderImplementationAllLadderStatus)
ladderRouter.delete("/user/:id/ladder/delete", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, softDeleteLadderApi)

//start all active ladders

ladderRouter.patch("/user/:id/ladder/start-stop-trading", auth, isAuthenticated, validateTradingIsEnable, checkCurrentTradingMode, handleLadderStartStopStatus)

//download ladder csv
ladderRouter.get("/user/:id/ladder/downloadCsv", auth, isAuthenticated, downloadLadderCsv);
module.exports = ladderRouter


