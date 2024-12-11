const {
  getProfitVsPriceOrders,
  fetchUserVisitedTicker,
  getExtraCashVsPrice,
  getAverageCostVsPrice,
  getAverageCostVsNumberOfStocks,
  getPriceVsValue,
  downloadProfitVsPriceCsv,
  downloadExtraCashVsPrice,
  downloadAverageCostVsPrice,
  downloadAverageCostVsNumberOfStocks,
  downloadPriceVsValue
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

analyticsRoutes.post(
  "/user/:id/analytics/priceVsValue",
  auth,
  getPriceVsValue
);

analyticsRoutes.post(
  "/user/:id/analytics/downloadProfitVsPriceCsv",
  auth,
  downloadProfitVsPriceCsv
);
analyticsRoutes.post(
  "/user/:id/analytics/downloadExtraCashVsPrice",
  auth,
  downloadExtraCashVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/downloadAverageCostVsPrice",
  auth,
  downloadAverageCostVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/downloadAverageCostVsNumberOfStocks",
  auth,
  downloadAverageCostVsNumberOfStocks
);
analyticsRoutes.post(
  "/user/:id/analytics/downloadPriceVsValue",
  auth,
  downloadPriceVsValue
);

analyticsRoutes.get("/user/:id/analytics", auth, fetchUserVisitedTicker);

module.exports = analyticsRoutes;
