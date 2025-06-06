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
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");
const { isAuthenticated } = require("../../controllers/authentication");

analyticsRoutes.use(
  "/user/:id/analytics",
  verifyUserToken,
  isAuthenticated,
  checkCurrentTradingMode
);
analyticsRoutes.post(
  "/user/:id/analytics/profitVsPrice",
  getProfitVsPriceOrders
);

analyticsRoutes.post(
  "/user/:id/analytics/extraCashVsPrice",
  getExtraCashVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/getAverageCostVsPrice",
  getAverageCostVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/getAverageCostVsNumberOfStocks",
  getAverageCostVsNumberOfStocks
);

analyticsRoutes.post("/user/:id/analytics/priceVsValue", getPriceVsValue);
analyticsRoutes.post(
  "/user/:id/analytics/price-vs-laddersValue",
  getPriceVsLaddersValue
);
analyticsRoutes.post(
  "/user/:id/analytics/differentialSellingPrice-vs-openOrderPrice",
  getDifferentialSellingPriceVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/unsettled-closed-buys",
  getUnsettledClosedBuys
);

analyticsRoutes.post(
  "/user/:id/analytics/settled-closed-buys",
  getSettledClosedBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/unsettled-recent-buys",
  getUnsettledRecentBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/settled-recent-buys",
  getSettledRecentBuys
);
analyticsRoutes.post("/user/:id/analytics/all-trade", getAllTrade);
analyticsRoutes.post(
  "/user/:id/analytics/price-vs-alpha",

  getAlphaVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/alphaGain-vs-price",

  getAlphaGainVsPrice
);

analyticsRoutes.post(
  "/user/:id/analytics/profit-vs-price/downloadCsv",

  downloadProfitVsPriceCsv
);

analyticsRoutes.post(
  "/user/:id/analytics/NoOfStock-vs-price/downloadCsv",
  downloadNoOfStockVsPriceCsv
);

analyticsRoutes.post(
  "/user/:id/analytics/price-vs-alpha/downloadCsv",

  downloadPriceVsAlpha
);
analyticsRoutes.post(
  "/user/:id/analytics/extraCash-vs-price/downloadCsv",

  downloadExtraCashVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/averageCost-vs-price/downloadCsv",

  downloadAverageCostVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/averageCost-vs-numberOfStocks/downloadCsv",

  downloadAverageCostVsNumberOfStocks
);
analyticsRoutes.post(
  "/user/:id/analytics/stockValue-vs-price/downloadCsv",

  downloadPriceVsValue
);
analyticsRoutes.post(
  "/user/:id/analytics/numberOfStocks-vs-stockValue/downloadCsv",

  downloadNumberOfStocksVsValue
);

analyticsRoutes.post(
  "/user/:id/analytics/laddersValue-vs-price/downloadCsv",

  downloadPriceVsLaddersValue
);
analyticsRoutes.post(
  "/user/:id/analytics/differentialSelling-vs-price/downloadCsv",

  downloadDifferentialSellingPriceVsPrice
);
analyticsRoutes.post(
  "/user/:id/analytics/unsettled-closed-buys/downloadCsv",

  downloadUnsettledClosedBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/settled-closed-buys/downloadCsv",

  downloadSettledClosedBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/unsettled-recent-buys/downloadCsv",

  downloadUnsettledRecentBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/settled-recent-buys/downloadCsv",

  downloadSettledRecentBuys
);
analyticsRoutes.post(
  "/user/:id/analytics/all-trade/downloadCsv",

  downloadAllTrade
);
analyticsRoutes.post(
  "/user/:id/analytics/alpha-vs-price/downloadCsv",

  downloadPriceVsAlpha
);
analyticsRoutes.post(
  "/user/:id/analytics/alphaGain-vs-price/downloadCsv",

  downloadAlphaGainVsPrice
);

analyticsRoutes.post("/user/:id/analytics", fetchUserVisitedTicker);

module.exports = analyticsRoutes;
