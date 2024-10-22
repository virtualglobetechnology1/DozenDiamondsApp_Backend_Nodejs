const express = require("express")

const cronRouter = express.Router()

const auth = require('../../auth');

const { getAllBseStockSymbols } = require("../../controllers/crons/stockPricePresenceChecker")
const { addNewlyListedBseStockInDb } = require("../../controllers/crons/addNewlyListedStock")

cronRouter.post("/api/v1/cron1", getAllBseStockSymbols)
cronRouter.post("/api/v1/cron2", addNewlyListedBseStockInDb)

module.exports = { cronRouter };