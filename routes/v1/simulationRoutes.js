const express = require("express");
const simulationRoutes = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  simualteTickerPrice,
} = require("../../controllers/ladder/ladderSimulationController");
const {
  fetchAllActiveSimulationTickers,
} = require("../../controllers/ladder/ladderController");
const { validateTradingIsEnable } = require("../../middleware/validate");

simulationRoutes.use(
  "/user/:id/",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode
);

simulationRoutes.post("/user/:id/simulate-stock/price", simualteTickerPrice);
simulationRoutes.get(
  "/user/:id/active-simulator-tickers/fetch",
  fetchAllActiveSimulationTickers
);

module.exports = simulationRoutes;
