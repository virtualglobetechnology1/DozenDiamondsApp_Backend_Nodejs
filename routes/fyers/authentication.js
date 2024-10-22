const express = require('express');
const fyersRoute = express.Router();
const auth = require('../../auth');

fyersRoute.post('/validateAuth');

module.exports = {fyersRoute};