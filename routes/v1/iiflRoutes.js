const express = require('express');
const iiflRouter = express.Router();

const auth = require("../../auth")

const { isAuthenticated } = require("../../controllers/authentication");
const { iiflcustomerLogin, authenticateIiflCred } = require('../../controllers/brokerApis/iiflApis/iiflApiController');
iiflRouter.post('/user/:id/iifl/login', auth, isAuthenticated, authenticateIiflCred);



module.exports = iiflRouter;
