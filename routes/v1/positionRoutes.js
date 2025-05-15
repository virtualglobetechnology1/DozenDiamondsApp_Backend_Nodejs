const express = require("express");
const positionRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  fetchAllOpenPositions,
  fetchAllOpenPositionsPostMethod,
  closePosition,
  downloadPositionCsv,
  ClosePositions,
} = require("../../controllers/position/positionController");
const { validateTradingIsEnable } = require("../../middleware/validate");

positionRouter.post(
  "/user/:id/open-positions/fetch-all",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchAllOpenPositionsPostMethod
);

positionRouter.get(
  "/user/:id/open-positions/fetch-all",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchAllOpenPositions
);

positionRouter.post(
  "/user/:id/position/close",
  auth,
  isAuthenticated,
  ClosePositions
);

positionRouter.get(
  "/user/:id/position/downloadCsv",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  downloadPositionCsv
);

module.exports = positionRouter;
