const { dd_watchlist } = require("../../models/stock/watchListModel");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const {
  dd_user_configurations,
  dd_selected_stocks,
} = require("../../util/associations");
const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");

const axios = require("axios");
const {
  incrementWatchListCount,
  decrementWatchlistCount,
} = require("./watchListMethod");
const { processGrammarFixes } = require("../reuse/textCorrectionService");
const { handleWebsocket } = require("../websocket/websocketController");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");

const addStockInWatchList = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    console.log("here is the request body", req.body);
    const { ticker_id } = req.body;
    console.log("here is thetickerId", ticker_id);
    const alreadyExistsList = [];

    const tradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: { reg_id: userId },
      raw: true,
    })
    const successfullyAddedList = [];

    for (const stock of ticker_id) {
      console.log("stock", stock);
      // Check if the stock exists in `dd_selected_stocks`
      const tickerLists = await dd_ticker_list.findOne({
        where: { ticker_id: stock },
        raw: true,
      });
      console.log("here is the tickerlist", tickerLists ,tradingMode?.trading_mode);
      // if (!selectedStocks) {
      //   // If stock not found, throw an error and stop further processing
      //   return errorResponse(
      //     res,
      //     400,
      //     `Stock with ID ${stock} is not selected. Please select it before adding to the watchlist.`,
      //     {}
      //   );
      // }

      // Check if the stock already exists in the watchlist
      const alreadyExists = await dd_watchlist.findOne({
        where: {
          wl_reg_id: userId,
          wl_ticker_id: stock,
          wl_security_code: tickerLists.ticker_security_code,
          wl_removed: 0,
          isDeleteWatchList: false
        },
        raw: true,
      });

      if (alreadyExists) {
        alreadyExistsList.push(stock);
      } else {
        // Add the stock to the watchlist
      const watchlist =  await dd_watchlist.create({
          wl_reg_id: userId,
          wl_ticker_id: tickerLists.ticker_id,
          wl_security_code: tickerLists.ticker_security_code,
          wl_ticker: tickerLists.ticker,
          wl_isin_no: tickerLists.ticker_isin_no,
          wl_exchange: tickerLists.ticker_exchange,
          wl_simulated_price: 0,
          wl_ltp_provided_by_broker: tickerLists.ss_ltp_provided_by_broker,
        });


        const recentRun = await dd_recent_run.findOne({where:{user_id:userId , trading_mode:tradingMode?.trading_mode}})
       
       const updateRecentRun = await dd_watchlist.update({recent_run:recentRun?.dataValues?.recent_run_id },{ where: { wl_id: watchlist?.dataValues?.wl_id , wl_reg_id: userId}} )


        // Add stock ID to the successfully added list
        successfullyAddedList.push(stock);

        // Increment the watchlist count
        await incrementWatchListCount(
          tickerLists.ticker_id,
          tickerLists.ticker,
          0,
          userId,
          tickerLists.ticker_security_code,
          tickerLists.ticker_isin_no,
          tickerLists.ticker_exchange,
          tradingMode?.trading_mode
        );
      }
    }

    // Prepare response message
    const message =
      alreadyExistsList.length > 0
        ? successfullyAddedList.length > 0
          ? "Stocks added to watchlist successfully. Some stocks were already in the watchlist."
          : "All stocks are already in the watchlist."
        : "Stocks added to watchlist successfully.";

    const mss = processGrammarFixes(message);
    return successResponse(res, 200, mss, null);
  } catch (error) {
    console.error("Error adding stock to watchlist:", error);
    return errorResponse(res, 500, "Internal Server Error", {
      error: error.message,
    });
  }
};

const fetchStocksInWatchList = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    console.log("userId", userId);

    // Fetch trading mode for the user
    const tradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: { reg_id: userId },
      raw: true,
    });

    if (!tradingMode) {
      return successResponse(res, 404, "User configuration not found");
    }

    

    // Determine which attribute to return based on trading_mode
    const priceAttribute =
      tradingMode?.trading_mode === "SIMULATION-PAPER"
        ? "wl_simulated_price"
        : "wl_ltp_provided_by_broker";

    console.log("priceAttribute", priceAttribute);

    // Fetch watchlist with the selected price attribute
    const watchList = await dd_watchlist.findAll({
      attributes: [
        "wl_ticker_id",
        "wl_id",
        "wl_isin_no",
        "wl_security_code",
        "wl_ticker",
        "wl_ltp_provided_by_broker",
        priceAttribute, // Include the price attribute based on trading mode
      ],
      where: { wl_reg_id: userId, wl_removed: 0 , isDeleteWatchList:false},
      raw: true,
    });

    if (watchList.length === 0) {
      return successResponse(res, 200, "No stocks in watchlist", []);
    }

    // For each stock in the watchlist, fetch ticker details
    const enrichedWatchList = await Promise.all(
      watchList.map(async (stock) => {
        const { wl_security_code ,wl_ticker } = stock;

        // Fetch ticker details for each stock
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

        const tickerPrice = await dd_stock.findOne({
          attributes: ["ticker_price"],
          where: { ticker_id: tickerDetails?.ticker_id },
          raw: true,
        });
        console.log("tickerDetails", tickerDetails, tickerPrice);
        try {
          await handleWebsocket(userId, tradingMode?.trading_mode);
        } catch (wsError) {
          console.error("Error sending data via WebSocket:", wsError);
        }
        return {
          ...stock,
          exchange: tickerDetails?.ticker_exchange || "Not Found",
          issuer_name: tickerDetails?.ticker_issuer_name || "Not Found",
          wl_ticker:wl_ticker || "Not Found",
          ticker_price: tickerPrice?.ticker_price || "Not Found",
          tradingMode: tradingMode?.trading_mode,
        };
      })
    );

    return successResponse(res, 200, "Success", enrichedWatchList);
  } catch (error) {
    console.error("Error fetching stocks in watchlist:", error);
    errorResponse(res, 500, "Internal Server Error", { error: error.message });
  }
};

const removeStockInWatchList = async (req, res) => {
  try {
    const requestData = req.body;
    const userId = convertToUnits(req.params.id);

    const wl_id = requestData.wl_id;
    // const tickerId = requestData.tickerId;
    const istickerIdPresentInWatchList = await dd_watchlist.findOne({
      where: { wl_id: wl_id  , isDeleteWatchList:false},
      raw: true,
    });

    if (istickerIdPresentInWatchList == null) {
      return errorResponse(res, 404, "Ticker not found", {
        description: "Invalid ticker ID.",
        suggestion: "Check the ticker id or contact support for assistance.",
      });
    }
    const isWatchListRemoved = await dd_watchlist.update(
      { wl_removed: 1 },
      { where: { wl_reg_id: userId, wl_id: wl_id } }
    );

    //remove dd_ticker_with_ladder
    await decrementWatchlistCount(
      istickerIdPresentInWatchList?.wl_ticker_id,
      userId
    );

    return successResponse(
      res,
      200,
      "Stock removed successfully",
      isWatchListRemoved
    );
  } catch (error) {
    errorResponse(res, 500);
  }
};

module.exports = {
  fetchStocksInWatchList,
  removeStockInWatchList,
  addStockInWatchList,
};
