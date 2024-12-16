const express = require('express');
const motilalOswalRouter = express.Router();

const auth = require("../../auth")

const { isAuthenticated } = require("../../controllers/authentication");
const { motilalOswalCustomerLogin, motilalOswalCustomerVerifyOtp, motilalOswalCustomerResendOtp, motilalOswalCustomerGetProfile, motilalOswalCustomerLogout } = require('../../controllers/brokerApis/motilalOswalApis/motilalOswalController');


motilalOswalRouter.post('/user/:id/motilal-oswal/login', auth, isAuthenticated,motilalOswalCustomerLogin);

motilalOswalRouter.post('/user/:id/motilal-oswal/verfiy-otp', auth, isAuthenticated, motilalOswalCustomerVerifyOtp);

motilalOswalRouter.post('/user/:id/motilal-oswal/resend-otp', auth, isAuthenticated, motilalOswalCustomerResendOtp);

motilalOswalRouter.post('/user/:id/motilal-oswal/fetch-profile', auth, isAuthenticated,motilalOswalCustomerGetProfile );

motilalOswalRouter.post('/user/:id/motilal-oswal/logout', auth, isAuthenticated,motilalOswalCustomerLogout );

module.exports = motilalOswalRouter;