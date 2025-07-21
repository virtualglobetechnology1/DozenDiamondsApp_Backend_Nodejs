const cron = require("node-cron");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_stock } = require("../../models/stock/stockModel");
const {
  errorResponse,
  successResponse,
  BadRequestError,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { getLatestStockPrice } = require("../stock/stockMethods");

// Function to fetch and process stock data
const checkAndFetchStockPrices = async (req, res) => {
  try {
    const userId = req.userId;
    const tradingMode = req.current_trading_mode;

    const userStocks = await dd_user_stock.findAll({
      attributes: ["us_ticker_id"], // Only fetch ticker_id
      where: {
        user_id: userId,
        isDeleteUserStock: false,
        trading_mode: tradingMode,
      },
      raw: true,
    });

    if (userStocks.length === 0) {
      return errorResponse(
        res,
        new BadRequestError(
          "No Stocks Found",
          404,
          "No stocks found for the user."
        ),
        req.url
      );
    }

    const tickerIds = userStocks.map((stock) => stock.us_ticker_id);

    const tickerPrices = await dd_stock.findAll({
      attributes: ["ticker_id", "ticker_price", "ticker_name", "ticker_exchange"],
      where: { ticker_id: tickerIds }, 
      raw: true,
    });

    for (const priceItem of tickerPrices) {
      const tickerDetails = { tickerId: priceItem.ticker_id, ticker: priceItem.ticker_name, exchange: priceItem.ticker_exchange }
      const latestPrice = await getLatestStockPrice(tickerDetails);
      if (latestPrice) {
        priceItem.ticker_price = latestPrice;
      }
    }

    if (tickerPrices.length === 0) {
      return successResponse(res, 200, "No Stock Found");
    }
    return successResponse(res, 200, "SuccessFully Fetched Data", tickerPrices);
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};

module.exports = checkAndFetchStockPrices;
