const express = require("express");

const userStockInUsedRouter = express.Router();

// const { addStockInSstbl, fetchStocksInSstbl, updateCashAllocate, fetchSsListWithLadderNames, removeStockInSstbl } = require("../../../controllers/selectedStocks/selectedStocksController");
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
const { addStockInUserStockTable } = require("../../controllers/userStocksUsed/userStocksUsedController");
// const { checkCurrentSelectedBroker } = require("../../middleware/tradingMode");

userStockInUsedRouter.post(
    "/user/:id/stock-in-used/add",
    auth,
    isAuthenticated,
    validateAddStockInSstbl,
    validateMaxStockLimit,
    addStockInUserStockTable
);
userStockInUsedRouter.delete(
    "/user/:id/stock-in-used/remove",
    auth,
    isAuthenticated,
    validateAddStockInSstbl,
    removeStockInSstbl
);
userStockInUsedRouter.get(
    "/user/:id/stock-in-used/fetch",
    auth,
    isAuthenticated,
    fetchStocksInSstbl
);

userStockInUsedRouter.patch(
    "/user/:id/stock-in-used/update",
    auth,
    isAuthenticated,
    updateCashAllocate
);
userStockInUsedRouter.get(
    "/user/:id/stock-in-used-with-ladder/fetch",
    auth,
    isAuthenticated,
    fetchSsListWithLadderNames
);

//smsApi Test
userStockInUsedRouter.post("/send/otp", testSmsApi);

module.exports = userStockInUsedRouter;
