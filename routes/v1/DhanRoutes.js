const express = require('express');
const dhanRouter = express.Router();

const auth = require("../../auth")
const { isAuthenticated } = require("../../controllers/authentication");
const { DhanCustomerLogin, DhanCustomerAllHoldings } = require('../../controllers/brokerApis/DhanApis/DhanApiController');

dhanRouter.post('/user/:id/dhanHq/login',auth, isAuthenticated,DhanCustomerLogin)

dhanRouter.post('/user/:id/dhanHq/Holding', auth ,isAuthenticated,DhanCustomerAllHoldings)

module.exports = dhanRouter;