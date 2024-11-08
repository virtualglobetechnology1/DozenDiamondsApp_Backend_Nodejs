const express = require('express');
const kotakNeoRouter = express.Router();

const auth = require("../../auth")

const { isAuthenticated } = require("../../controllers/authentication");
const { kotakNeoCustomerLogin } = require("../../controllers/brokerApis/kotakNeoApis/kotakNeoApiController");
const { KotakGenerateSessionTokenStep3 } = require('../../controllers/brokerApis/kotakNeoApis/kotakNeoApiMethods');
kotakNeoRouter.post('/user/:id/kotak-neo/send-otp', auth, isAuthenticated, kotakNeoCustomerLogin);
kotakNeoRouter.post('/user/:id/kotak-neo/login/otp', KotakGenerateSessionTokenStep3);



module.exports = kotakNeoRouter;
