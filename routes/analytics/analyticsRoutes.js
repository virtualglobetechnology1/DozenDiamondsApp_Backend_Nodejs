const express = require("express");
const analyticsRoute = express.Router();

const auth = require("../../auth");

const {
  getRecentVisitedStocks,
  getStockAnalyticsByMonth,
  getUnsettleBuyTradeList,
  getSettleBuyTradeList,
  getAllTradeList,
  getTradesProfitByMonth,
  basicwebsocketConsole,
} = require("../../controllers/analytics/analyticsController");
// const {getAllTradeDataByName}= require("../../controllers/analytics/analyticsFunctions")

analyticsRoute.get("/websocket", basicwebsocketConsole);
/**
 * @swagger
 * /user/:id/analytics:
 *   get:
 *     summary: Get an example
 *     description: Get an example from the server
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             example:
 *               message: 'Example data'
 */
analyticsRoute.get("/user/:id/analytics", auth, getRecentVisitedStocks);
analyticsRoute.post(
  "/user/:id/stock/analytics/profit-vs-price",
  auth,
  getStockAnalyticsByMonth
);
analyticsRoute.post(
  "/user/:id/stock/analytics/profit-vs-price/downloadCsv",
  auth,
  getStockAnalyticsByMonth
);

//
analyticsRoute.post(
  "/user/:id/stock/analytic/unsettled-buy",
  auth,
  getUnsettleBuyTradeList
);
//download csv
analyticsRoute.post(
  "/user/:id/stock/analytic/unsettled-buy/downloadCSV",
  auth,
  getUnsettleBuyTradeList
);
analyticsRoute.post(
  "/user/:id/stock/analytic-table/settled-trade",
  auth,
  getSettleBuyTradeList
);
analyticsRoute.post(
  "/user/:id/stock/analytic-table/settled-trade/downloadCSV",
  auth,
  getSettleBuyTradeList
);

//Get-All Trade List
analyticsRoute.post(
  "/user/:id/stock/analytic-table/allTradeList",
  auth,
  getAllTradeList
);
//download All Trade csv
analyticsRoute.post(
  "/user/:id/stock/analytic-table/allTradeList/downloadcsv",
  auth,
  getAllTradeList
);

//Alpha gain analysis
analyticsRoute.post(
  "/user/:id/stock/analytics/alpha-gain",
  auth,
  getTradesProfitByMonth
);
analyticsRoute.post(
  "/user/:id/stock/analytics/alpha-gain/downloadcsv",
  auth,
  getTradesProfitByMonth
);

//Actual vs compute analysis
analyticsRoute.post(
  "/user/:id/stock/analytics/actual-vs-compute",
  auth,
  getTradesProfitByMonth
);
analyticsRoute.post(
  "/user/:id/stock/analytics/actual-vs-compute/downloadcsv",
  auth,
  getTradesProfitByMonth
);

module.exports = { analyticsRoute };
