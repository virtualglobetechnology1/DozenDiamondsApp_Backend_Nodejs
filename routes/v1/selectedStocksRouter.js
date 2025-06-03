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
  verifyUserToken,
  isAuthenticated,
  validateAddStockInSstbl,
  validateMaxStockLimit,
  checkCurrentTradingMode,
  addStockInSstbl
);
selectedStockRouter.delete(
  "/user/selected-stock/remove",
  verifyUserToken,
  isAuthenticated,
  validateAddStockInSstbl,
  removeStockInSstbl
);
selectedStockRouter.get(
  "/user/selected-stock/fetch",
  verifyUserToken,
  isAuthenticated,
  checkCurrentTradingMode,
  fetchStocksInSstbl
);

selectedStockRouter.patch(
  "/user/selected-stock/update",
  verifyUserToken,
  isAuthenticated,
  updateCashAllocate
);
selectedStockRouter.get(
  "/user/selected-stock-with-ladder/fetch",
  verifyUserToken,
  isAuthenticated,
  fetchSsListWithLadderNames
);

selectedStockRouter.post("/send/otp", testSmsApi);

module.exports = selectedStockRouter;
