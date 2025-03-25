const express = require("express");
const angelOneRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { angelOneCustomerLogin, angelOneCustomerPortfolioGetHoldings, getAngelOneCustomerPortfolioGetAllHoldings, getAngelOneCustomerPortfolioGetPosition, convertPositionAngelOneCustomerPortfolio, getAngelOnePlaceOrder, getAngelOneModifyOrder, angelOneCancelOrder, angelOneOrderBook, getAngelOneTradeBook, getAngelOneLTPData, getAngelOneIndividualOrderStatus, getAngelOneLiveMarketData, angelOneFundsAndMargins, angelOneCustomerProfile, angelOneLogout, angelOneCreateRule, angelOneRuleDetails, angelOneCancelRule, angelOneRuleList, handleAngelOneOrderStatusWS, getAngelOnePreviousDayCloseTickerPrice, angelOneCustomerReLogin  } = require("../../controllers/brokerApis/angelOneApis/angelOneApiController");

angelOneRouter.use(
  "/user/:id",
  auth,
  isAuthenticated,
  checkCurrentTradingMode
);

angelOneRouter.post('/user/:id/angelOneCustomerLogin', angelOneCustomerLogin);

angelOneRouter.post('/user/:id/angelOneCustomerReLogin', angelOneCustomerReLogin);

angelOneRouter.get('/user/:id/angelOneCustomerFundsAndMargins', angelOneFundsAndMargins)

angelOneRouter.get('/user/:id/angelOneCustomerProfile', angelOneCustomerProfile)

angelOneRouter.post('/user/:id/angelOneCustomerLogout', angelOneLogout)

//Protflio and Holdings

angelOneRouter.get('/user/:id/angelOneCustomerPortfolioGetHoldings', angelOneCustomerPortfolioGetHoldings)

angelOneRouter.get('/user/:id/angelOneCustomerPortfolioGetAllHoldings', getAngelOneCustomerPortfolioGetAllHoldings)

angelOneRouter.get('/user/:id/angelOneCustomerPortfolioGetPosition', getAngelOneCustomerPortfolioGetPosition)

angelOneRouter.post('/user/:id/angelOneCustomerPortfolioConvertPosition', convertPositionAngelOneCustomerPortfolio)

// Orders

angelOneRouter.post('/user/:id/angelOneCustomerPortfolioPlaceOrder', getAngelOnePlaceOrder)

angelOneRouter.post('/user/:id/angelOneCustomerPortfolioModifyOrder', getAngelOneModifyOrder)

angelOneRouter.post('/user/:id/angelOneCustomerPortfolioCancelOrder', angelOneCancelOrder)

angelOneRouter.get('/user/:id/angelOneCustomerOrderbook', angelOneOrderBook)

angelOneRouter.get('/user/:id/angelOneCustomerTradebook', getAngelOneTradeBook)

angelOneRouter.post('/user/:id/angelOneCustomerGetLTPData', getAngelOneLTPData)

angelOneRouter.post('/user/:id/angelOneCustomerIndividualOrderStatus', getAngelOneIndividualOrderStatus)

angelOneRouter.post('/user/:id/angelOneCustomerLiveMarketData', getAngelOneLiveMarketData)

angelOneRouter.post('/user/:id/order/angelOneCreateRule', angelOneCreateRule);

angelOneRouter.post('/user/:id/order/angelOneRuleDetails', angelOneRuleDetails);

angelOneRouter.post('/user/:id/order/angelOneRuleList', angelOneRuleList);

angelOneRouter.post('/user/:id/order/angelOneCancelRule', angelOneCancelRule);

angelOneRouter.post('/user/:id/order/handleAngelOneOrderStatusWS', handleAngelOneOrderStatusWS );

angelOneRouter.post('/user/:id/getAngelOnePreviousDayCloseTickerPrice', getAngelOnePreviousDayCloseTickerPrice );

module.exports = angelOneRouter;