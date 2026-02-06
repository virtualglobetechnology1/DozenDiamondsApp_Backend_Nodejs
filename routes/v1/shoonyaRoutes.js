const express = require("express");
const shoonyaRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { shoonyaCustomerLogin, getShoonyaPlaceOrder, shoonyaOrderbook, getShoonyaCancelOrder } = require("../../controllers/brokerApis/shoonyaApis/shoonyaApiController");
//const { shoonyaPlaceOrder } = require("../../controllers/brokerApis/shoonyaApis/shoonyaMethod");



shoonyaRouter.post("/user/:id/shoonyaCustomerLogin", auth, isAuthenticated, shoonyaCustomerLogin)
shoonyaRouter.get("/user/:id/shoonyaOrderBook", shoonyaOrderbook);
shoonyaRouter.post("/user/:id/shoonya/cancelOrder", getShoonyaCancelOrder);
// sharKhanRouter.get("/user/:id/active-simulator-tickers/fetch", auth, isAuthenticated,)
// tradeRouter.get("/ticker/sector-list", auth, searchSectorSymbolList)
shoonyaRouter.post("/user/:id/shoonyaPlaceOrder", auth, isAuthenticated, getShoonyaPlaceOrder)

shoonyaRouter.post("/user/:id/shoonyaCancelOrder", auth, isAuthenticated, getShoonyaPlaceOrder)
//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = shoonyaRouter   