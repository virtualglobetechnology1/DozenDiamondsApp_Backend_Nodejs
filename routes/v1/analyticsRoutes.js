const {
  getProfitVsPriceOrders,
  fetchUserVisitedTicker,
  getExtraCashVsPrice,
  getAverageCostVsPrice,
  getAverageCostVsNumberOfStocks
} = require("../../controllers/analytics/analyticsController");
const express = require("express");
const analyticsRoutes = express.Router();
const auth = require("../../auth");

analyticsRoutes.post(
  "/user/:id/analytics/profitVsPrice",
  auth,
  getProfitVsPriceOrders
);

analyticsRoutes.post(
  "/user/:id/analytics/extraCashVsPrice",
  auth,
  getExtraCashVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/getAverageCostVsPrice",
  auth,
  getAverageCostVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/getAverageCostVsNumberOfStocks",
  auth,
  getAverageCostVsNumberOfStocks
);

analyticsRoutes.get("/user/:id/analytics", auth, fetchUserVisitedTicker);

module.exports = analyticsRoutes;
