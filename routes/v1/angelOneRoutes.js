const express = require("express");
const angelOneRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { angelOneCustomerLogin, angelOneCustomerProtflioGetHoldings, getangelOneCustomerProtflioGetAllHoldings, getangelOneCustomerProtflioGetPosition, convertPositionangelOneCustomerProtflio, getAngelOnePlaceOrder, getAngelOneModifyOrder, angelOneCancelOrder, angelOneOrderBook, getAngelOneTradeBook, getAngelOneLTPData, getAngelOneIndividualOrderStatus, getAngelOneLiveMarketData, angelOneFundsAndMargins, angelOneCustomerProfile, angelOneLogout } = require("../../controllers/brokerApis/angelOneApis/angelOneApiController");

angelOneRouter.use(
    "/user/:id",
    auth,
    isAuthenticated,
    checkCurrentTradingMode
  );

  angelOneRouter.post('/user/:id/angelOneCustomerLogin',angelOneCustomerLogin);

  angelOneRouter.get('/user/:id/angelOneCustomerFundsAndMargins',angelOneFundsAndMargins)

  angelOneRouter.get('/user/:id/angelOneCustomerProfile',angelOneCustomerProfile)

  angelOneRouter.post('/user/:id/angelOneCustomerLogout',angelOneLogout)

  //Protflio and Holdings

  angelOneRouter.get('/user/:id/angelOneCustomerProtflioGetHoldings',angelOneCustomerProtflioGetHoldings)

  angelOneRouter.get('/user/:id/angelOneCustomerProtflioGetAllHoldings',getangelOneCustomerProtflioGetAllHoldings)

  angelOneRouter.get('/user/:id/angelOneCustomerProtflioGetPosition',getangelOneCustomerProtflioGetPosition)

  angelOneRouter.post('/user/:id/angelOneCustomerProtflioConvertPosition',convertPositionangelOneCustomerProtflio)

  // Orders

  angelOneRouter.post('/user/:id/angelOneCustomerProtflioPlaceOrder',getAngelOnePlaceOrder)

  angelOneRouter.post('/user/:id/angelOneCustomerProtflioModifyOrder',getAngelOneModifyOrder)

  angelOneRouter.post('/user/:id/angelOneCustomerProtflioCancelOrder',angelOneCancelOrder)

  angelOneRouter.get('/user/:id/angelOneCustomerOrderbook',angelOneOrderBook)

  angelOneRouter.get('/user/:id/angelOneCustomerTradebook',getAngelOneTradeBook)

  angelOneRouter.post('/user/:id/angelOneCustomerGetLTPData',getAngelOneLTPData)

  angelOneRouter.post('/user/:id/angelOneCustomerIndividualOrderStatus',getAngelOneIndividualOrderStatus)

  angelOneRouter.post('/user/:id/angelOneCustomerLiveMarketData',getAngelOneLiveMarketData)

 




module.exports = angelOneRouter;