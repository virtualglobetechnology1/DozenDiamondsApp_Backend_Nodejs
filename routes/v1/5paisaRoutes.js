
const express = require("express");
const fivePaisaRouter = express.Router();
const auth = require("../../auth");
const {
  get5paisaCustomerRequestToken,
  get5paisaCustomerAccessToken,
  get5paisaCustomerNetWisePosition,
  get5paisaCustomerPortfolio,
  get5paisaCustomerFundsManagement,
} = require("../../controllers/brokerApis/5paisaApis/5paisaApiController");
const { isAuthenticated } = require("../../controllers/authentication");

fivePaisaRouter.post(
  "/user/:id/5paisaCustomerRequestToken", auth, isAuthenticated,
  get5paisaCustomerRequestToken
);

fivePaisaRouter.post(
  "/user/:id/5paisaCustomerAccessToken", auth, isAuthenticated,
  get5paisaCustomerAccessToken
);

fivePaisaRouter.post(
  "/user/:id/5paisaCustomer/PortflioManagement/Holdings", auth, isAuthenticated,
  get5paisaCustomerPortfolio
);

fivePaisaRouter.post(
  "/user/:id/5paisaCustomer/NetWisePosition", auth, isAuthenticated,
  get5paisaCustomerNetWisePosition
);

fivePaisaRouter.post(
  "/user/:id/5paisaCustomer/FundsManagement", auth, isAuthenticated,
  get5paisaCustomerFundsManagement
);

module.exports = fivePaisaRouter