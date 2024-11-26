
const express = require("express");
const smcRouter = express.Router();
const auth = require("../../auth");
const {
  fetchSmcTradeToken,
  fetchSmcverfiyOTP,
  generateSmcAccessToken,
  fetchSmcTradeHolding,
  fetchSmcTradePosition,
  updateSmcTradePosition,
} = require("../../controllers/brokerApis/SMCApis/smcApiController");
const { isAuthenticated } = require("../../controllers/authentication");

smcRouter.post(
  "/user/:id/smcTradeCustomerToken", auth, isAuthenticated,
  fetchSmcTradeToken
);

smcRouter.post(
  "/user/:id/smcTradeCustomerverfiyOTP", auth, isAuthenticated,
  fetchSmcverfiyOTP
);

smcRouter.post(
  "/user/:id/smcTradeCustomerAccessToken", auth, isAuthenticated,
  generateSmcAccessToken
);

smcRouter.get(
  "/user/:id/smcTradeCustomerHolding", auth, isAuthenticated,
  fetchSmcTradeHolding
);

smcRouter.get(
  "/user/:id/smcTradeCustomerPosition", auth, isAuthenticated,
  fetchSmcTradePosition
);

smcRouter.put(
  "/user/:id/smcTradeCustomerPosition", auth, isAuthenticated,
  updateSmcTradePosition
);

module.exports = smcRouter;
