const express = require("express");
const {
  getHistoricalDataByticker,
  getHistoricalDataBytickerCheck,
} = require("../../controllers/historicalDataController/historicalApiController");

// const { getAllData } = require('../../controllers/historicalDataController/histocialDataApiController');

const historicalDataRouter = express.Router();

// historicalDataRouter.get('/csv', getAllData);

const auth = require("../../auth");

historicalDataRouter.post(
  "/user/:id/past-data-check",
  auth,
  getHistoricalDataBytickerCheck
);

historicalDataRouter.post(
  "/user/:id/past-data",
  auth,
  getHistoricalDataByticker
);

module.exports = historicalDataRouter;
