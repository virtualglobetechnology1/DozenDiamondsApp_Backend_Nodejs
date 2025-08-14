const express = require("express");
const ZerodhaRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { zerodhaCustomerLogin, getAccessToken } = require("../../controllers/brokerApis/zerodha/zerodhaController");


ZerodhaRouter.post(
    "/user/:id/zerodha/login",
    auth,
    isAuthenticated,
    zerodhaCustomerLogin
);


ZerodhaRouter.get(
    "/zerodha/callback",  
    getAccessToken
)
module.exports = ZerodhaRouter;