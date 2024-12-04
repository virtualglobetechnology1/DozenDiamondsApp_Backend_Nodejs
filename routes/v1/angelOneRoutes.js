const express = require("express");
const angelOneRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { angelOneCustomerLogin } = require("../../controllers/brokerApis/angelOneApis/angelOneApiController");

angelOneRouter.use(
    "/user/:id",
    auth,
    isAuthenticated,
    checkCurrentTradingMode
  );

  angelOneRouter.post('/user/:id/angelOneCustomerLogin',angelOneCustomerLogin);
module.exports = angelOneRouter;