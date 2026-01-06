const express = require("express");
const { getHoldingsOfAStock } = require("../../controllers/priorBuy/priorBuyController");
const priorBuyRouter = express.Router();

priorBuyRouter.post("/getHoldingsOfAStock", getHoldingsOfAStock);

module.exports = priorBuyRouter;