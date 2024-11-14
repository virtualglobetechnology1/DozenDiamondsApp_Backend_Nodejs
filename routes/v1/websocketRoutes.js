const express = require("express");
const webSocketRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { handleWebsocketStartStop } = require("../../controllers/websocket/websocketController");
const { triggerDozendiamondsWebSocket } = require("../../controllers/websocket/websocketMethods");



webSocketRouter.post("/user/:id/smart-api/websocket", auth, isAuthenticated, handleWebsocketStartStop)
webSocketRouter.get("/user/:id/trigger-websocket", auth, isAuthenticated, triggerDozendiamondsWebSocket)
// tradeRouter.get("/ticker/sector-list", auth, searchSectorSymbolList)

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = webSocketRouter


