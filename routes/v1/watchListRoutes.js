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
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");

watchListRouter.post(
  "/user/watchlist/add",
  verifyUserToken,
  isAuthenticated,
  checkCurrentTradingMode,
  addStockInWatchList
);

watchListRouter.get(
  "/user/:id/watchlist/fetch",
  verifyUserToken,
  isAuthenticated,
  checkCurrentTradingMode,
  fetchStocksInWatchList
);

watchListRouter.delete(
  "/user/:id/watchlist/remove",
  verifyUserToken,
  isAuthenticated,
  checkCurrentTradingMode,
  removeStockInWatchList
);

module.exports = watchListRouter;
