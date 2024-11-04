const express = require('express');
const kotakNeoRouter = express.Router();

const auth = require("../../auth")

const { isAuthenticated } = require("../../controllers/authentication");
const { kotakNeoCustomerLogin } = require("../../controllers/brokerApis/kotakNeoApis/kotakNeoApiController")
kotakNeoRouter.post('/user/:id/kotak-neo/login', auth, isAuthenticated, kotakNeoCustomerLogin);



module.exports = kotakNeoRouter;
