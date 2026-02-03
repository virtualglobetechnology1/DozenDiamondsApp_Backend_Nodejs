const express = require("express");
const sharKhanRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { sharekhanCustomerLogin, sharekhanGetOrdersForDay, sharekhanCancelOrder } = require("../../controllers/brokerApis/sharKhanApis/sharKhanApiController");



sharKhanRouter.post("/user/:id/sharekhan/sharekhanCustomerLogin", auth, isAuthenticated, sharekhanCustomerLogin)
sharKhanRouter.get("/user/:id/sharekhan/shareKhanOrderbook", sharekhanGetOrdersForDay)
sharKhanRouter.post("/user/:id/sharekhan/sharekhanCancelOrder", sharekhanCancelOrder)
// sharKhanRouter.get("/user/:id/active-simulator-tickers/fetch", auth, isAuthenticated,)
// tradeRouter.get("/ticker/sector-list", auth, searchSectorSymbolList)

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = sharKhanRouter