const express = require("express");
const {
  getStockParametersRecommendation,
} = require("../../controllers/stockParameterRecommendation/stockParametersRecommendationController");
const stockParameterRecommendationRouter = express.Router();

stockParameterRecommendationRouter.post(
  "/user/:id/stock-recommendation/parameters",
  getStockParametersRecommendation
);

module.exports = stockParameterRecommendationRouter;
