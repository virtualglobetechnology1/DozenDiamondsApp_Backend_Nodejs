const express = require("express");

const cronRouter = express.Router();

const auth = require("../../auth");

// const {
//   getAllBseStockSymbols,
// } = require("../../controllers/crons/stockPricePresenceChecker");
// const {
//   addNewlyListedBseStockInDb,
// } = require("../../controllers/crons/addNewlyListedStock");
const {
  ladderFinderFunction,
} = require("../../controllers/cronScheduler/ladderCornJobs");

// cronRouter.post("/api/v1/cron1", getAllBseStockSymbols);
// cronRouter.post("/api/v1/cron2", addNewlyListedBseStockInDb);
cronRouter.get("/ladderFinderFunction", ladderFinderFunction);

module.exports = cronRouter;
