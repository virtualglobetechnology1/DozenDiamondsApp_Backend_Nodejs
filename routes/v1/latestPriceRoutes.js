const express = require("express");
const latestPriceRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const checkAndFetchStockPrices = require("../../controllers/latestPrice/latesttickerprize");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");

latestPriceRouter.get(
  "/user/:id/latest-price",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  checkAndFetchStockPrices
);

module.exports = latestPriceRouter;
