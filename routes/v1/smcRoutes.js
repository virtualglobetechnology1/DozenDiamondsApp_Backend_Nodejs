const {
  fetchSmcTradeToken,
  fetchSmcverfiyOTP,
  generateSmcAccessToken,
  fetchSmcTradeHolding,
  fetchSmcTradePosition,
  updateSmcTradePosition,
} = require("../../controllers/brokerApis/SMCApis/smcApiController");

smcRouter.post(
  "/api/v1/user/:userID/smcTradeCustomerToken",
  fetchSmcTradeToken
);

smcRouter.post(
  "/api/v1/user/:userID/smcTradeCustomerverfiyOTP",
  fetchSmcverfiyOTP
);

smcRouter.post(
  "/api/v1/user/:userID/smcTradeCustomerAccessToken",
  generateSmcAccessToken
);

smcRouter.get(
  "/api/v1/user/:userID/smcTradeCustomerHolding",
  fetchSmcTradeHolding
);

smcRouter.get(
  "/api/v1/user/:userID/smcTradeCustomerPosition",
  fetchSmcTradePosition
);

smcRouter.put(
  "/api/v1/user/:userID/smcTradeCustomerPosition",
  updateSmcTradePosition
);

module.exports = smcRouter;
