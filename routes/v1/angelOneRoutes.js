const express = require("express");
const angelOneRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  angelOneCustomerLogin,
  angelOneCustomerPortfolioGetHoldings,
  getAngelOneCustomerPortfolioGetAllHoldings,
  getAngelOneCustomerPortfolioGetPosition,
  convertPositionAngelOneCustomerPortfolio,
  getAngelOnePlaceOrder,
  getAngelOneModifyOrder,
  angelOneCancelOrder,
  angelOneOrderBook,
  getAngelOneTradeBook,
  getAngelOneLTPData,
  getAngelOneIndividualOrderStatus,
  getAngelOneLiveMarketData,
  angelOneFundsAndMargins,
  angelOneCustomerProfile,
  angelOneLogout,
  angelOneCreateRule,
  angelOneRuleDetails,
  angelOneCancelRule,
  angelOneRuleList,
  handleAngelOneOrderStatusWS,
  getAngelOnePreviousDayCloseTickerPrice,
  angelOneCustomerReLogin,
  angelOneModifyRule,
  angelOneBrokerageCalculatorController,
} = require("../../controllers/brokerApis/angelOneApis/angelOneApiController");
const cleanErrorHandler = require("../../middleware/clean_error_handler");

angelOneRouter.post(
  "/user/:id/angelOneCustomerLogin",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneCustomerLogin,
  cleanErrorHandler
);

angelOneRouter.post(
  "/user/:id/BrokerReLogin",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneCustomerReLogin
);

angelOneRouter.get(
  "/user/:id/angelOneCustomerFundsAndMargins",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneFundsAndMargins
);

angelOneRouter.get(
  "/user/:id/angelOneCustomerProfile",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneCustomerProfile
);

angelOneRouter.post(
  "/user/:id/angelOneCustomerLogout",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneLogout
);

//Protflio and Holdings

angelOneRouter.get(
  "/user/:id/angelOneCustomerPortfolioGetHoldings",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneCustomerPortfolioGetHoldings
);

angelOneRouter.get(
  "/user/:id/angelOneCustomerPortfolioGetAllHoldings",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getAngelOneCustomerPortfolioGetAllHoldings
);

angelOneRouter.get(
  "/user/:id/angelOneCustomerPortfolioGetPosition",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getAngelOneCustomerPortfolioGetPosition
);

angelOneRouter.post(
  "/user/:id/angelOneCustomerPortfolioConvertPosition",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  convertPositionAngelOneCustomerPortfolio
);

// Orders

angelOneRouter.post(
  "/user/:id/angelOneCustomerPortfolioPlaceOrder",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getAngelOnePlaceOrder
);

angelOneRouter.post(
  "/user/:id/angelOneCustomerPortfolioModifyOrder",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getAngelOneModifyOrder
);

angelOneRouter.post(
  "/user/:id/angelOneCustomerPortfolioCancelOrder",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneCancelOrder
);

angelOneRouter.get(
  "/user/:id/angelOneCustomerOrderbook",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneOrderBook
);

angelOneRouter.get(
  "/user/:id/angelOneCustomerTradebook",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getAngelOneTradeBook
);

angelOneRouter.post(
  "/user/:id/angelOneCustomerGetLTPData",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getAngelOneLTPData
);

angelOneRouter.post(
  "/user/:id/angelOneCustomerIndividualOrderStatus",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getAngelOneIndividualOrderStatus
);

angelOneRouter.post(
  "/user/:id/angelOneBrokerageCalculator",
  // auth,
  // isAuthenticated,
  // checkCurrentTradingMode,
  angelOneBrokerageCalculatorController
);

angelOneRouter.post(
  "/user/:id/angelOneCustomerLiveMarketData",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getAngelOneLiveMarketData
);

angelOneRouter.post(
  "/user/:id/order/angelOneCreateRule",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneCreateRule
);

angelOneRouter.post(
  "/user/:id/order/angelOneRuleDetails",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneRuleDetails
);

angelOneRouter.put(
  "/user/:id/order/angelOneModifyRuleDetails",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneModifyRule
);

angelOneRouter.post(
  "/user/:id/order/angelOneRuleList",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneRuleList
);

angelOneRouter.post(
  "/user/:id/order/angelOneCancelRule",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  angelOneCancelRule
);

angelOneRouter.post(
  "/user/:id/order/handleAngelOneOrderStatusWS",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  handleAngelOneOrderStatusWS
);

angelOneRouter.post(
  "/user/:id/getAngelOnePreviousDayCloseTickerPrice",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  getAngelOnePreviousDayCloseTickerPrice
);

module.exports = angelOneRouter;
