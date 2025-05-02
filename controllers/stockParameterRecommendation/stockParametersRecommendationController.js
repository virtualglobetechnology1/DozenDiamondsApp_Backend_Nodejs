const {
  dd_stock_recommended_parameter,
} = require("../../models/stockRecommendedParameters/stockRecommendedParametersModel");
const {
  successResponse,
  InternalServerError,
  errorResponse,
} = require("../errorhandler/responseHandler");

const getStockParametersRecommendation = async (req, res) => {
  try {
    const tickers = req.body.ticker;

    let listOfStockRecommendatedParameters = [];
    for (let ticker of tickers) {
      const recommendateParameters =
        await dd_stock_recommended_parameter.findOne({
          where: { ticker: ticker },
          raw: true,
        });

      if (recommendateParameters != null) {
        listOfStockRecommendatedParameters.push(recommendateParameters);
      }
    }
    return successResponse(
      res,
      200,
      "Stock Recommended Parameters received",
      listOfStockRecommendatedParameters
    );
  } catch (error) {
    console.error("error in the getStockParametersRecommendation: ", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while getStockParametersRecommendation."
      ),
      req.url
    );
  }
};
module.exports = { getStockParametersRecommendation };
