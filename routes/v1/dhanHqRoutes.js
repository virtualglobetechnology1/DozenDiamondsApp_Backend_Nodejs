const express = require('express');
const dhanHqRouter = express.Router();

const auth = require("../../auth")
const { isAuthenticated } = require("../../controllers/authentication");
dhanHqRouter.post('/user/:id/dhanHq/login', auth, isAuthenticated,);
dhanHqRouter.post('/user/:id/dhanHq/login/otp',);



module.exports = dhanHqRouter;
