const express = require("express");

const watchListRouter = express.Router();

const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const {
  fetchStocksInWatchList,
  removeStockInWatchList,
  addStockInWatchList,
} = require("../../controllers/watchList/watchListController");

watchListRouter.post(
  "/user/:id/watchlist/add",
  auth,
  isAuthenticated,
  addStockInWatchList
);

watchListRouter.get(
  "/user/:id/watchlist/fetch",
  auth,
  isAuthenticated,
  fetchStocksInWatchList
);

// watchListRouter.delete("/user/:id/watchlist/remove", auth, isAuthenticated, removeStockInWatchList);

module.exports = watchListRouter;
