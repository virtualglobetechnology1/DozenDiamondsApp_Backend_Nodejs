const express = require("express");

const watchListRouter = express.Router();

const {
  fetchStocksInWatchList,
  removeStockInWatchList,
  addStockInWatchList,
} = require("../../controllers/watchList/watchListController");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
watchListRouter.use("/user/:id/watchlist", checkCurrentTradingMode);
watchListRouter.post("/user/watchlist/add", addStockInWatchList);

watchListRouter.get("/user/:id/watchlist/fetch", fetchStocksInWatchList);

watchListRouter.delete("/user/:id/watchlist/remove", removeStockInWatchList);

module.exports = watchListRouter;
