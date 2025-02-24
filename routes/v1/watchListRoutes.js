const express = require("express");

const watchListRouter = express.Router();

const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const {
  fetchStocksInWatchList,
  removeStockInWatchList,
  addStockInWatchList,
} = require("../../controllers/watchList/watchListController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");

watchListRouter.post(
  "/user/:id/watchlist/add",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  addStockInWatchList
);


watchListRouter.get(
  "/user/:id/watchlist/fetch",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  fetchStocksInWatchList
);


watchListRouter.delete("/user/:id/watchlist/remove", auth, isAuthenticated,checkCurrentTradingMode, removeStockInWatchList);

module.exports = watchListRouter;
