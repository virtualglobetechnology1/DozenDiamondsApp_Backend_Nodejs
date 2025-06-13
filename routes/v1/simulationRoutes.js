const express = require("express");
const simulationRoutes = express.Router();
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  simualteTickerPrice,
} = require("../../controllers/ladder/ladderSimulationController");
const {
  fetchAllActiveSimulationTickers,
} = require("../../controllers/ladder/ladderController");
const { validateTradingIsEnable } = require("../../middleware/validate");

simulationRoutes.post(
  "/user/:id/simulate-stock/price",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  simualteTickerPrice
);
simulationRoutes.get(
  "/user/:id/active-simulator-tickers/fetch",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  fetchAllActiveSimulationTickers
);

module.exports = simulationRoutes;
