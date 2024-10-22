const express = require('express');
const stockRoute = express.Router();

const auth = require('../../auth');

//validator
const { getStockValidator } = require("../../validation/stockValidation")

const {
    getbsesectorlist,
    getbsestocksnamebysector, getStockByName, searchBySectorAndticker
} = require('../../controllers/stocks/stockController');

// stockRoute.post('/getbsestocksnamebysector', auth, getbsestocksnamebysector);
stockRoute.post('/getbsestocksnamebysector', auth, searchBySectorAndticker);
stockRoute.get('/getbsesectorlist', auth, getbsesectorlist);

//get stock by name

stockRoute.get("/name", auth, getStockValidator, getStockByName)

module.exports = { stockRoute };