const express = require("express");
const { healthApi } = require("../../controllers/health/healthController");

// const { getAllData } = require('../../controllers/historicalDataController/histocialDataApiController');

const healthApiRouter = express.Router();

// historicalDataRouter.get('/csv', getAllData);

healthApiRouter.get("/health", healthApi);

module.exports = healthApiRouter;
