const express = require("express");
const latestPriceRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const checkAndFetchStockPrices = require("../../controllers/latestPrice/latesttickerprize");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");

latestPriceRouter.get(
  "/user/latest-price",
  verifyUserToken,
  isAuthenticated,
  checkCurrentTradingMode,
  checkAndFetchStockPrices
);

module.exports = latestPriceRouter;
