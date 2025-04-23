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
  downloadPriceVsValue,
  getPriceVsLaddersValue,
  downloadPriceVsLaddersValue,
  downloadNumberOfStocksVsValue,
  getDifferentialSellingPriceVsPrice,
  downloadDifferentialSellingPriceVsPrice,
  getUnsettledClosedBuys,
  downloadUnsettledClosedBuys,
  getSettledClosedBuys,
  downloadSettledClosedBuys,
  getUnsettledRecentBuys,
  getSettledRecentBuys,
  downloadUnsettledRecentBuys,
  downloadSettledRecentBuys,
  getAllTrade,
  downloadAllTrade,
  downloadPriceVsAlpha,
  getAlphaGainVsPrice,
  downloadAlphaGainVsPrice,
  getAlphaVsPrice,
  downloadNoOfStockVsPriceCsv,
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

analyticsRoutes.post("/user/:id/analytics/priceVsValue", auth, getPriceVsValue);
analyticsRoutes.post(
  "/user/:id/analytics/price-vs-laddersValue",
  auth,
  getPriceVsLaddersValue
);
analyticsRoutes.post(
  "/user/:id/analytics/differentialSellingPrice-vs-openOrderPrice",
  auth,
  getDifferentialSellingPriceVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/unsettled-closed-buys",
  auth,
  getUnsettledClosedBuys
);

analyticsRoutes.post(
  "/user/:id/analytics/settled-closed-buys",
  auth,
  getSettledClosedBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/unsettled-recent-buys",
  auth,
  getUnsettledRecentBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/settled-recent-buys",
  auth,
  getSettledRecentBuys
);
analyticsRoutes.post("/user/:id/analytics/all-trade", auth, getAllTrade);
analyticsRoutes.post(
  "/user/:id/analytics/price-vs-alpha",
  auth,
  getAlphaVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/alphaGain-vs-price",
  auth,
  getAlphaGainVsPrice
);

analyticsRoutes.post(
  "/user/:id/analytics/profit-vs-price/downloadCsv",
  auth,
  downloadProfitVsPriceCsv
);

analyticsRoutes.post(
  "/user/:id/analytics/NoOfStock-vs-price/downloadCsv",
  auth,
  downloadNoOfStockVsPriceCsv
);


analyticsRoutes.post(
  "/user/:id/analytics/price-vs-alpha/downloadCsv",
  auth,
  downloadPriceVsAlpha
)
analyticsRoutes.post(
  "/user/:id/analytics/extraCash-vs-price/downloadCsv",
  auth,
  downloadExtraCashVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/averageCost-vs-price/downloadCsv",
  auth,
  downloadAverageCostVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/averageCost-vs-numberOfStocks/downloadCsv",
  auth,
  downloadAverageCostVsNumberOfStocks
);
analyticsRoutes.post(
  "/user/:id/analytics/stockValue-vs-price/downloadCsv",
  auth,
  downloadPriceVsValue
);
analyticsRoutes.post(
  "/user/:id/analytics/numberOfStocks-vs-stockValue/downloadCsv",
  auth,
  downloadNumberOfStocksVsValue
);

analyticsRoutes.post(
  "/user/:id/analytics/laddersValue-vs-price/downloadCsv",
  auth,
  downloadPriceVsLaddersValue
);
analyticsRoutes.post(
  "/user/:id/analytics/differentialSelling-vs-price/downloadCsv",
  auth,
  downloadDifferentialSellingPriceVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/unsettled-closed-buys/downloadCsv",
  auth,
  downloadUnsettledClosedBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/settled-closed-buys/downloadCsv",
  auth,
  downloadSettledClosedBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/unsettled-recent-buys/downloadCsv",
  auth,
  downloadUnsettledRecentBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/settled-recent-buys/downloadCsv",
  auth,
  downloadSettledRecentBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/all-trade/downloadCsv",
  auth,
  downloadAllTrade
);
analyticsRoutes.post(
  "/user/:id/analytics/alpha-vs-price/downloadCsv",
  auth,
  downloadPriceVsAlpha
);
analyticsRoutes.post(
  "/user/:id/analytics/alphaGain-vs-price/downloadCsv",
  auth,
  downloadAlphaGainVsPrice
);

analyticsRoutes.post("/user/:id/analytics", auth, fetchUserVisitedTicker);

module.exports = analyticsRoutes;
