const express = require("express");
const {
  getStockParametersRecommendation,
} = require("../../controllers/stockParameterRecommendation/stockParametersRecommendationController");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");
const stockParameterRecommendationRouter = express.Router();

stockParameterRecommendationRouter.post(
  "/user/stock-recommendation/parameters",
  verifyUserToken,
  getStockParametersRecommendation
);

module.exports = stockParameterRecommendationRouter;
