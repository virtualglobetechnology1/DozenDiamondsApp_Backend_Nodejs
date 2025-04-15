const express = require("express");
const selectedStockRouter = express.Router();
const { testSmsApi } = require("../../controllers/sms/awsSnsController");
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const {
  addStockInSstbl,
  fetchStocksInSstbl,
  updateCashAllocate,
  fetchSsListWithLadderNames,
  removeStockInSstbl,
} = require("../../controllers/selectedStocks/selectedStocksController");
const {
  validateAddStockInSstbl,
  validateMaxStockLimit,
} = require("../../middleware/validate");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");

selectedStockRouter.post(
  "/user/:id/selected-stock/add",
  auth,
  isAuthenticated,
  validateAddStockInSstbl,
  validateMaxStockLimit,
  checkCurrentTradingMode,
  addStockInSstbl
);
selectedStockRouter.delete(
  "/user/:id/selected-stock/remove",
  auth,
  isAuthenticated,
  validateAddStockInSstbl,
  removeStockInSstbl
);
selectedStockRouter.get(
  "/user/:id/selected-stock/fetch",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  fetchStocksInSstbl
);

selectedStockRouter.patch(
  "/user/:id/selected-stock/update",
  auth,
  isAuthenticated,
  updateCashAllocate
);
selectedStockRouter.get(
  "/user/:id/selected-stock-with-ladder/fetch",
  auth,
  isAuthenticated,
  fetchSsListWithLadderNames
);


selectedStockRouter.post("/send/otp", testSmsApi);

module.exports = selectedStockRouter;
