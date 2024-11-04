const express = require('express');
const iciciBreezeRouter = express.Router();

const auth = require("../../auth")

const { isAuthenticated } = require("../../controllers/authentication");
const { iciciCustomerLogin, fetchStockPriceUsingIciciBroker } = require('../../controllers/brokerApis/iciciSecuritiesApis/iciciSecuritiesApiController');
iciciBreezeRouter.post('/user/:id/icici-breeze/login', auth, isAuthenticated, iciciCustomerLogin);
iciciBreezeRouter.post('/user/:id/icici-breeze/stock-price', auth, isAuthenticated, fetchStockPriceUsingIciciBroker);



module.exports = iciciBreezeRouter;