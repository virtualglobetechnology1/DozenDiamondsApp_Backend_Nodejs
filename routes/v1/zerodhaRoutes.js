const express = require("express");

const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const zerodhaRouter = express.Router()
const cleanErrorHandler = require("../../middleware/clean_error_handler");
const { zerodhaCustomerLogin } = require("../../controllers/brokerApis/zerodha/zerodhaController");
console.log("zerodha testing now  ...")
zerodhaRouter.post(
    "/user/:id/zerodhaCustomerLogin",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  zerodhaCustomerLogin,
  cleanErrorHandler
);

module.exports = zerodhaRouter