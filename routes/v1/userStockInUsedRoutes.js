const express = require("express");
const userStockInUsedRouter = express.Router();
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
const {
  addStockInUserStockTable,
} = require("../../controllers/userStocksUsed/userStocksUsedController");
const verifyToken = require("../../auth");

userStockInUsedRouter.post(
  "/user/stock-in-used/add",
  verifyToken,
  isAuthenticated,
  validateAddStockInSstbl,
  validateMaxStockLimit,
  addStockInUserStockTable
);
userStockInUsedRouter.delete(
  "/user/stock-in-used/remove",
  verifyToken,
  isAuthenticated,
  validateAddStockInSstbl,
  removeStockInSstbl
);
userStockInUsedRouter.get(
  "/user/stock-in-used/fetch",
  verifyToken,
  isAuthenticated,
  fetchStocksInSstbl
);

userStockInUsedRouter.patch(
  "/user/stock-in-used/update",
  verifyToken,
  isAuthenticated,
  updateCashAllocate
);
userStockInUsedRouter.get(
  "/user/stock-in-used-with-ladder/fetch",
  verifyToken,
  isAuthenticated,
  fetchSsListWithLadderNames
);

//smsApi Test
userStockInUsedRouter.post("/send/otp", testSmsApi);

module.exports = userStockInUsedRouter;
