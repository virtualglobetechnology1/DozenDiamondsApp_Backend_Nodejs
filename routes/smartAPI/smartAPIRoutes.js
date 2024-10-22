const express = require("express");

const smartApiRouters = express.Router();

// const auth = require("../../auth");
// const {
//   getSmartApiProfile,
//   getRefreshJwtAndFeedTokens,
//   getHistoricalCandleData,
//   getRms,
//   placeLimitOrder,
//   getOrders,
//   getPosition,
//   getLiveDataOldWebSocket,
//   getAxiosLiveDataWebSocket,

//   cancleLimitOrder,
// } = require("../../controllers/smartAPIs/smartApiControllers");
// const {
//   getOrderStatus,
// } = require("../../controllers/smartAPIs/smartApiOrderWebSocket");
// const {
//   getWebSocketData,
// } = require("../../controllers/smartAPIs/smartAPIWebSocket");

// const {
//   getLtpStockListByTokenSymbols,
// } = require("../../controllers/smartAPIs/smartApiFunctions.js");

// const {
//   getOrderBook,
//   getTradeBook,
//   getHoldings,
//   getPositions,
//   cancleOrderByOrderId,
//   getAllGettRuleList,
//   modifyGttByOrderId,
//   closeGTTOrder,
// } = require("../../controllers/simulated-broker-apis/smartApiTradeController");

// // const {
// //   switchToMarketCurrentPrice,
// // } = require("../../controllers/ladderSimulation/switchToMarketPrice");

// const {
//   generateSmartApiToken,
// } = require("../../controllers/corn-scheduler/corn");
// // const { generateMarketCsv } = require("../../controllers/marketCsv/marketCsv");

// smartApiRouters.get("/smart-api/get-user-profile", getSmartApiProfile);
// smartApiRouters.get("/smart-api/get-web-socket", getRefreshJwtAndFeedTokens);
// smartApiRouters.get("/smart-api/get-candle-data", getHistoricalCandleData);
// smartApiRouters.get("/smart-api/get-rms", getRms);

// //Order APIS
// smartApiRouters.post("/smart-api/place-limit-order", placeLimitOrder);
// smartApiRouters.get("/smart-api/get-orders", getOrders);
// smartApiRouters.get("/smart-api/get-positions", getPosition);
// smartApiRouters.get("/smart-api/get-live-data", getLiveDataOldWebSocket);
// smartApiRouters.get("/smart-api/get-ltp", getLtpStockListByTokenSymbols);
// smartApiRouters.get(
//   "/smart-api/get-live-axios-data",
//   getAxiosLiveDataWebSocket
// );
// smartApiRouters.get("/smart-api/get-order-status", getOrderStatus);
// smartApiRouters.get("/smart-api/get-order-book", getOrderBook);
// smartApiRouters.get("/smart-api/get-trade-book", getTradeBook);
// smartApiRouters.get("/smart-api/get-holdings", getHoldings);
// smartApiRouters.get("/smart-api/get-positions", getPositions);
// smartApiRouters.get("/smart-api/cancle-order", cancleOrderByOrderId);

// //
// smartApiRouters.get("/smart-api/fetch-gtt-rule", getAllGettRuleList);
// smartApiRouters.post("/smart-api/modify-gtt-rule", modifyGttByOrderId);
// smartApiRouters.post("/smart-api/cancle-gtt-rule", closeGTTOrder);
// smartApiRouters.post("/smart-api/cancle-limit-order", cancleLimitOrder);
// smartApiRouters.get("/smart-api/smart-api-token", generateSmartApiToken);
// // smartApiRouters.post(
// //   "/user/:id/smart-api/switch-to-market-price",
// //   switchToMarketCurrentPrice
// // );
// // smartApiRouters.post("/create-csv", generateMarketCsv);

module.exports = { smartApiRouters };
