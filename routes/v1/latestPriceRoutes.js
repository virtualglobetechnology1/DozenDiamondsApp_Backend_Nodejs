const express = require("express");
const latestPriceRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const checkAndFetchStockPrices = require("../../controllers/latestPrize/latesttickerprize");

latestPriceRouter.get(
  "/user/:id/latest-price",
  auth,
  isAuthenticated,
  checkAndFetchStockPrices
);

module.exports = latestPriceRouter;
