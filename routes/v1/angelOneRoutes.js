const express = require("express");
const angelOneRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { angelOneCustomerLogin, angelOneCustomerPortflioGetHoldings, getangelOneCustomerPortflioGetAllHoldings, getangelOneCustomerPortflioGetPosition, convertPositionangelOneCustomerPortflio, getAngelOnePlaceOrder, getAngelOneModifyOrder, angelOneCancelOrder, angelOneOrderBook, getAngelOneTradeBook, getAngelOneLTPData, getAngelOneIndividualOrderStatus, getAngelOneLiveMarketData, angelOneFundsAndMargins, angelOneCustomerProfile, angelOneLogout, angelOneCreateRule, angelOneRuleDetails, angelOneCancelRule, angelOneRuleList } = require("../../controllers/brokerApis/angelOneApis/angelOneApiController");

angelOneRouter.use(
  "/user/:id",
  auth,
  isAuthenticated,
  checkCurrentTradingMode
);

angelOneRouter.post('/user/:id/angelOneCustomerLogin', angelOneCustomerLogin);

angelOneRouter.get('/user/:id/angelOneCustomerFundsAndMargins', angelOneFundsAndMargins)

angelOneRouter.get('/user/:id/angelOneCustomerProfile', angelOneCustomerProfile)

angelOneRouter.post('/user/:id/angelOneCustomerLogout', angelOneLogout)

//Protflio and Holdings

angelOneRouter.get('/user/:id/angelOneCustomerPortflioGetHoldings', angelOneCustomerPortflioGetHoldings)

angelOneRouter.get('/user/:id/angelOneCustomerPortflioGetAllHoldings', getangelOneCustomerPortflioGetAllHoldings)

angelOneRouter.get('/user/:id/angelOneCustomerPortflioGetPosition', getangelOneCustomerPortflioGetPosition)

angelOneRouter.post('/user/:id/angelOneCustomerPortflioConvertPosition', convertPositionangelOneCustomerPortflio)

// Orders

angelOneRouter.post('/user/:id/angelOneCustomerPortflioPlaceOrder', getAngelOnePlaceOrder)

angelOneRouter.post('/user/:id/angelOneCustomerPortflioModifyOrder', getAngelOneModifyOrder)

angelOneRouter.post('/user/:id/angelOneCustomerPortflioCancelOrder', angelOneCancelOrder)

angelOneRouter.get('/user/:id/angelOneCustomerOrderbook', angelOneOrderBook)

angelOneRouter.get('/user/:id/angelOneCustomerTradebook', getAngelOneTradeBook)

angelOneRouter.post('/user/:id/angelOneCustomerGetLTPData', getAngelOneLTPData)

angelOneRouter.post('/user/:id/angelOneCustomerIndividualOrderStatus', getAngelOneIndividualOrderStatus)

angelOneRouter.post('/user/:id/angelOneCustomerLiveMarketData', getAngelOneLiveMarketData)

angelOneRouter.post('/user/:id/order/angelOneCreateRule', angelOneCreateRule);

angelOneRouter.post('/user/:id/order/angelOneRuleDetails', angelOneRuleDetails);

angelOneRouter.post('/user/:id/order/angelOneRuleList', angelOneRuleList);

angelOneRouter.post('/user/:id/order/angelOneCancelRule', angelOneCancelRule);



module.exports = angelOneRouter;