const express = require('express');
const { InsertCsvFileToDb, InsertCsvFileToDbAtOnce, getHistoricalDataByticker } = require('../../controllers/historicalDataController/historicalApiController');

const { getAllData } = require('../../controllers/historicalDataController/histocialDataApiController');

const historicalDataRouter = express.Router();


historicalDataRouter.get('/csv', getAllData);


const auth = require("../../auth")

// Route to add a user to the waitlist
historicalDataRouter.get('/insert-csv', auth, InsertCsvFileToDb);
historicalDataRouter.get('/v1/insert-csv', auth, InsertCsvFileToDbAtOnce);
historicalDataRouter.post('/user/:id/past-data', auth, getHistoricalDataByticker);



module.exports = { historicalDataRouter };
