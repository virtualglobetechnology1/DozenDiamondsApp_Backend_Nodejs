const express = require('express');
const motilalOswalRouter = express.Router();

const auth = require("../../auth")

const { isAuthenticated } = require("../../controllers/authentication");
const { motilalOswalCustomerLogin, motilalOswalCustomerGetProfile, motilalOrderBook } = require('../../controllers/brokerApis/motilalOswalApis/motilalOswalApiController');


motilalOswalRouter.post('/user/:id/motilal-oswal/login', auth, isAuthenticated, motilalOswalCustomerLogin);

motilalOswalRouter.post('/user/:id/motilal-oswal/fetch-profile', auth, isAuthenticated, motilalOswalCustomerGetProfile);
motilalOswalRouter.get('/user/:id/motilal-oswal/orderBook', motilalOrderBook);


module.exports = motilalOswalRouter;