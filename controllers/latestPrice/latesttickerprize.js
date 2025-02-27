const cron = require("node-cron");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_stock } = require("../../models/stock/stockModel");
const {
  errorResponse,
  successResponse,
} = require("../errorhandler/responseHandler");

// Function to fetch and process stock data
const checkAndFetchStockPrices = async (req, res) => {
  try {
    const userId = req.params.id;
    const tradingMode = req.current_trading_mode

    // Fetch user's stocks
    const userStocks = await dd_user_stock.findAll({
      attributes: ["us_ticker_id"], // Only fetch ticker_id
      where: { user_id: userId, isDeleteUserStock: false ,trading_mode:tradingMode },
      raw: true,
    });

    if (userStocks.length === 0) {
      return errorResponse(res, 400, "No Stock Found");
    }

    // Extract ticker_ids into an array
    const tickerIds = userStocks.map((stock) => stock.us_ticker_id);

    console.log(`Ticker IDs for user ${userId}:`, tickerIds);

    // Fetch ticker prices from dd_stock table
    const tickerPrices = await dd_stock.findAll({
      attributes: ["ticker_id", "ticker_price", "ticker_name"],
      where: { ticker_id: tickerIds }, // Match ticker_ids
      raw: true,
    });

    if (tickerPrices.length === 0) {
      return successResponse(res, 400, "No Stock Found");
    }

    return successResponse(res, 200, "SuccessFully Fetched Data", tickerPrices);

    // Perform any further processing with tickerPrices
  } catch (error) {
    return errorResponse(
      res,
      500,
      "Internal Server Error",
      {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      error.message
    );
  }
};

module.exports = checkAndFetchStockPrices;
