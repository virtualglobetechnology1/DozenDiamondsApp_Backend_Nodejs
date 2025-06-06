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
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");

selectedStockRouter.post(
  "/user/selected-stock/add",

  validateAddStockInSstbl,
  validateMaxStockLimit,
  checkCurrentTradingMode,
  addStockInSstbl
);
selectedStockRouter.delete(
  "/user/selected-stock/remove",

  validateAddStockInSstbl,
  removeStockInSstbl
);
selectedStockRouter.get(
  "/user/selected-stock/fetch",

  checkCurrentTradingMode,
  fetchStocksInSstbl
);

selectedStockRouter.patch(
  "/user/selected-stock/update",

  updateCashAllocate
);
selectedStockRouter.get(
  "/user/selected-stock-with-ladder/fetch",

  fetchSsListWithLadderNames
);

selectedStockRouter.post("/send/otp", testSmsApi);

module.exports = selectedStockRouter;
