const {
  dd_stock_recommended_parameter,
} = require("../../models/stockRecommendedParameters/stockRecommendedParametersModel");
const { successResponse } = require("../errorhandler/responseHandler");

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
      console.log(
        "here is the recommendate parameters ",
        recommendateParameters
      );
      if (recommendateParameters != null) {
        listOfStockRecommendatedParameters.push(recommendateParameters);
      } else {
        listOfStockRecommendatedParameters.push({});
      }
    }
    await successResponse(
      res,
      200,
      `Stock Recommended Parameters received`,
      listOfStockRecommendatedParameters
    );
  } catch (err) {
    console.error("error in the getStockParametersRecommendation: ", err);
    throw err;
  }
};
module.exports = { getStockParametersRecommendation };
