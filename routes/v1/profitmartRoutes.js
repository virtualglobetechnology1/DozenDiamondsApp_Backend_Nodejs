const express = require("express");
const profitMartRouter = express.Router()
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { profitmartCustomerLogin, getProfitmartOrderBook } = require("../../controllers/brokerApis/profimartApis/profitmartApiController");

profitMartRouter.post(
  "/user/:id/profitmartCustomerLogin",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  profitmartCustomerLogin
);

profitMartRouter.get("/user/:id/profitmartOrderBook", getProfitmartOrderBook)
// profitMartRouter.post("/user/:id/profitmartCancelOrder", sharekhanCancelOrder)

module.exports = profitMartRouter