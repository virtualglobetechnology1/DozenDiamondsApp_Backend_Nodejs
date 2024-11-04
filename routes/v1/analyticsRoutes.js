const {
  getProfitVsPriceOrders,
} = require("../../controllers/analytics/analyticsController");
const express = require("express");
const analyticsRoutes = express.Router();
const auth = require("../../auth");

analyticsRoutes.get(
  "/user/:id/analytics/profitVsPrice",
  auth,
  getProfitVsPriceOrders
);

module.exports = analyticsRoutes;
