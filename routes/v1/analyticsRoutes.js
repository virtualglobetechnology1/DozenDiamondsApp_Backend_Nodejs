const {
  getProfitVsPriceOrders,
  fetchUserVisitedTicker,
} = require("../../controllers/analytics/analyticsController");
const express = require("express");
const analyticsRoutes = express.Router();
const auth = require("../../auth");

analyticsRoutes.post(
  "/user/:id/analytics/profitVsPrice",
  auth,
  getProfitVsPriceOrders
);

analyticsRoutes.get("/user/:id/analytics", auth, fetchUserVisitedTicker);

module.exports = analyticsRoutes;
