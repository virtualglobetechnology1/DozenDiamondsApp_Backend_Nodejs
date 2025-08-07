const { dd_watchlist } = require("../../models/stock/watchListModel");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const {
  dd_user_configurations,
  dd_selected_stocks,
} = require("../../util/associations");
const {
  successResponse,
  errorResponse,
  BadRequestError,
  InternalServerError,
  NotFoundError,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");

const axios = require("axios");
const {
  incrementWatchListCount,
  decrementWatchlistCount,
} = require("./watchListMethod");
const { processGrammarFixes } = require("../reuse/textCorrectionService");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { getLatestStockPrice } = require("../stock/stockMethods");

const addStockInWatchList = async (req, res) => {
  try {
    const userId = Number(req.userId);
    console.log("here is the request body", req.body);
    const { ticker_id } = req.body;
    console.log("here is thetickerId", ticker_id);
    if (!Array.isArray(ticker_id) || ticker_id.length === 0) {
      return errorResponse(
        res,
        new BadRequestError(
          "Invalid Request",
          400,
          "ticker_id should be a non-empty array."
        ),
        req.url
      );
    }
    const alreadyExistsList = [];
    const tradingMode = req.current_trading_mode;

    console.log("trading_____mode", tradingMode);
    const successfullyAddedList = [];

    for (const stock of ticker_id) {
      console.log("stock", stock);

      const tickerLists = await dd_ticker_list.findOne({
        where: { ticker_id: stock },
        raw: true,
      });
      console.log(
        "here is the tickerlist",
        tickerLists,
        tradingMode?.trading_mode
      );

      const alreadyExists = await dd_watchlist.findOne({
        where: {
          wl_reg_id: userId,
          wl_ticker_id: stock,
          wl_security_code: tickerLists.ticker_security_code,
          wl_removed: 0,
          isDeleteWatchList: false,
          trading_mode: tradingMode,
        },
        raw: true,
      });

      if (alreadyExists) {
        alreadyExistsList.push(stock);
      } else {
        // Add the stock to the watchlist
        const watchlist = await dd_watchlist.create({
          wl_reg_id: userId,
          wl_ticker_id: tickerLists.ticker_id,
          wl_security_code: tickerLists.ticker_security_code,
          wl_ticker: tickerLists.ticker,
          wl_isin_no: tickerLists.ticker_isin_no,
          wl_exchange: tickerLists.ticker_exchange,
          wl_simulated_price: 0,
          wl_ltp_provided_by_broker: tickerLists.ss_ltp_provided_by_broker,
          trading_mode: tradingMode,
        });

        const recentRun = await dd_recent_run.findOne({
          where: { user_id: userId, trading_mode: tradingMode },
        });

        const updateRecentRun = await dd_watchlist.update(
          { recent_run: recentRun?.dataValues?.recent_run_id },
          { where: { wl_id: watchlist?.dataValues?.wl_id, wl_reg_id: userId } }
        );

        // Add stock ID to the successfully added list
        successfullyAddedList.push(stock);

        await incrementWatchListCount(
          tickerLists.ticker_id,
          tickerLists.ticker,
          0,
          userId,
          tickerLists.ticker_security_code,
          tickerLists.ticker_isin_no,
          tickerLists.ticker_exchange,
          tradingMode
        );
      }
    }

    const message =
      alreadyExistsList.length > 0
        ? successfullyAddedList.length > 0
          ? "Stocks added to watchlist successfully. Some stocks were already in the watchlist."
          : "All stocks are already in the watchlist."
        : "Stocks added to watchlist successfully.";

    return successResponse(res, 200, processGrammarFixes(message), null);
  } catch (error) {
    console.error("Error adding stock to watchlist:", error);
    return errorResponse(
      res,
      new InternalServerError("Internal Server Error", 500, error.message),
      req.url
    );
  }
};

const fetchStocksInWatchList = async (req, res) => {
  try {
    const userId = Number(req.userId);
    const tradingMode = req.current_trading_mode;
    console.log("userId", userId);

    const priceAttribute =
      tradingMode === "SIMULATION-PAPER"
        ? "wl_simulated_price"
        : "wl_ltp_provided_by_broker";

    console.log("priceAttribute", priceAttribute);

    const watchList = await dd_watchlist.findAll({
      attributes: [
        "wl_ticker_id",
        "wl_id",
        "wl_isin_no",
        "wl_security_code",
        "wl_ticker",
        "wl_ltp_provided_by_broker",
        priceAttribute,
      ],
      where: {
        wl_reg_id: userId,
        wl_removed: 0,
        isDeleteWatchList: false,
        trading_mode: tradingMode,
      },
      raw: true,
    });
    console.log("here is the watchList", userId, watchList);

    if (watchList.length === 0) {
      return successResponse(res, 200, "No stocks in watchlist", []);
    }

    const enrichedWatchList = await Promise.all(
      watchList.map(async (stock) => {
        const { wl_security_code, wl_ticker } = stock;

        const tickerDetails = await dd_ticker_list.findOne({
          attributes: [
            "ticker_id",
            "ticker_security_code",
            "ticker_exchange",
            "ticker_issuer_name",
            "ticker",
          ],
          where: { ticker_security_code: wl_security_code },
          raw: true,
        });
        const stockDetails = await dd_stock.findOne({ attributes: ["ticker_id", "ticker_name", "ticker_exchange"], where: { ticker_id: tickerDetails?.ticker_id }, raw: true });
        
        if(!stockDetails){
          return {
            ...stock,
            exchange: "Not Found",
            issuer_name: "Not Found",
            wl_ticker: "Not Found",
            ticker_price: "Not Found",
            tradingMode: tradingMode?.trading_mode
          };
        }
        const tickerData = { tickerId: tickerDetails?.ticker_id, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
        const currentPrice = await getLatestStockPrice(tickerData);

        return {
          ...stock,
          exchange: tickerDetails?.ticker_exchange || "Not Found",
          issuer_name: tickerDetails?.ticker_issuer_name || "Not Found",
          wl_ticker: wl_ticker || "Not Found",
          ticker_price: currentPrice || "Not Found",
          tradingMode: tradingMode?.trading_mode,
        };
      })
    );

    return successResponse(res, 200, "Success", enrichedWatchList);
  } catch (error) {
    console.error("Error fetching stocks in watchlist:", error);
    return errorResponse(
      res,
      new InternalServerError("Internal Server Error", 500, error.message),
      req.url
    );
  }
};

const removeStockInWatchList = async (req, res) => {
  try {
    const requestData = req.body;
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;

    const wl_id = requestData.wl_id;

    const istickerIdPresentInWatchList = await dd_watchlist.findOne({
      where: {
        wl_id: wl_id,
        isDeleteWatchList: false,
        trading_mode: tradingMode,
      },
      raw: true,
    });

    if (!istickerIdPresentInWatchList) {
      return errorResponse(
        res,
        new NotFoundError(
          "Ticker Not Found",
          404,
          "Invalid ticker ID. Please check the ID or contact support."
        ),
        req.url
      );
    }

    const isWatchListRemoved = await dd_watchlist.update(
      { wl_removed: 1 },
      { where: { wl_reg_id: userId, wl_id: wl_id } }
    );

    await decrementWatchlistCount(
      istickerIdPresentInWatchList?.wl_ticker_id,
      userId,
      tradingMode
    );

    return successResponse(res, 200, "Stock removed successfully", {
      affectedRows: isWatchListRemoved,
    });
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while removing Stock From WatchList."
      ),
      req.url
    );
  }
};

module.exports = {
  fetchStocksInWatchList,
  removeStockInWatchList,
  addStockInWatchList,
};
