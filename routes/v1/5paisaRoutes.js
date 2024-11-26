const {
  get5paisaCustomerRequestToken,
  get5paisaCustomerAccessToken,
  get5paisaCustomerNetWisePosition,
  get5paisaCustomerPortfolio,
  get5paisaCustomerFundsManagement,
} = require("../../controllers/brokerApis/5paisaApis/5paisaApiController");

router.post(
  "/api/v1/user/:id/5paisaCustomerRequestToken",
  get5paisaCustomerRequestToken
);

router.post(
  "/api/v1/user/:id/5paisaCustomerAccessToken",
  get5paisaCustomerAccessToken
);

router.post(
  "/api/v1/user/:userID/5paisaCustomer/PortflioManagement/Holdings",
  get5paisaCustomerPortfolio
);

router.post(
  "/api/v1/user/:userID/5paisaCustomer/NetWisePosition",
  get5paisaCustomerNetWisePosition
);

router.post(
  "/api/v1/user/:userID/5paisaCustomer/FundsManagement",
  get5paisaCustomerFundsManagement
);
