const express = require("express");
const {
  getStockParametersRecommendation,
} = require("../../controllers/stockParameterRecommendation/stockParametersRecommendationController");
const stockParameterRecommendationRouter = express.Router();

stockParameterRecommendationRouter.post(
  "/user/:id/stock-recommendation/parameters",
  getStockParametersRecommendation
);

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = stockParameterRecommendationRouter;
