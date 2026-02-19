const { dd_user_stock } = require("../../models/stock/userStocksModel");
const {
  dd_ticker_with_ladder,
} = require("../../models/tickerWithLadder/tickerWithLadderModel");
const { dd_selected_stocks } = require("../../util/associations");
const { generateSmartApiToken } = require("../cronScheduler/corn");
const { errorResponse } = require("../errorhandler/responseHandler");
const { getLtpStockListByTokenSymbols } = require("../smartAPIs/smartApiFunctions");

const getLadderCreationTickers = async (userId, tradingMode) => {
  try {
    const ladderCreationTickerList = await dd_selected_stocks.findAll({
      attributes: [
        "ss_id",
        "ss_reg_id",
        "ss_ticker_id",
        "ss_ticker",
        "ss_security_code",
        ["ss_simulated_price", "ss_current_price"],
        "ss_exchange",
        "sort_order",
      ],
      where: {
        ss_reg_id: userId,
        ss_removed: 0,
        isDeletedSelectedStocks: false,
        trading_mode: tradingMode,
      },
      order: [["sort_order", "ASC"]],
      raw: false, // IMPORTANT – we need model instances
    });

    await Promise.all(
      ladderCreationTickerList.map(async (ladderCreation) => {
        let bseTokenSymbolList = [];
        let nseTokenSymbolList = [];
        let nasdaqTokenSymbolList = [];
        let nyseTokenSymbolList = [];

        if (ladderCreation.ss_exchange === "NSE") {
          nseTokenSymbolList.push(ladderCreation.ss_security_code);
        } else if (ladderCreation.ss_exchange === "BSE") {
          bseTokenSymbolList.push(ladderCreation.ss_security_code);
        }
        else if (ladderCreation.ss_exchange === "NASDAQ") {
          nasdaqTokenSymbolList.push(ladderCreation.ss_ticker);
        }
        else if (ladderCreation.ss_exchange === "NYSE") {
          nyseTokenSymbolList.push(ladderCreation.ss_ticker);
        }

        let tickerDetails = await getLtpStockListByTokenSymbols(
          bseTokenSymbolList,
          nseTokenSymbolList,
          nasdaqTokenSymbolList,
          nyseTokenSymbolList
        );
        console.log("tickerDetails before retry", tickerDetails);
        let count = 0;
        while (count < 2 && (
          (tickerDetails.errorCode && ["AG8001", "AB4030"].includes(tickerDetails.errorCode)) ||
          (tickerDetails.unfetched && tickerDetails.unfetched.some(item => ["AG8001", "AB4030"].includes(item.errorCode)))
        )) {
          console.log("Retrying to generate token and fetch data...");
          await generateSmartApiToken();
          tickerDetails = await getLtpStockListByTokenSymbols(
            [bseTokenSymbolList],
            [nseTokenSymbolList]
          );
          console.log("tickerDetails after retry", tickerDetails);
          count++;
        }
        const ltpPrice =
          tickerDetails?.success === false
            ? 5000
            : tickerDetails?.fetched?.[0]?.ltp || 5000;

        // ✅ Save new current price in DB
        await ladderCreation.update({
          ss_current_price: ltpPrice,
        });

        // Optional: update instance value for response
        ladderCreation.setDataValue("ss_current_price", String(ltpPrice));
      })
    );

    return {
      status: true,
      message: "Success",
      statusCode: 200,
      data: {
        ladder_creation_ticker_list: ladderCreationTickerList,
      },
    };
  } catch (error) {
    console.error("error", error);
    return {
      status: false,
      message: "Internal Server Error",
      statusCode: 500,
    };
  }
};


const decrementSelectedStockCount = async (tickerId) => {
  try {
    console.log("here is the tickerId , ", tickerId);
    const tickerRecord = await dd_ticker_with_ladder.findOne({
      where: { ladder_ticker_id: tickerId },
    });

    if (tickerRecord) {
      // Decrement the selected_ticker_count
      tickerRecord.selected_ticker_count -= 1;

      // Check if all counts are zero
      if (
        tickerRecord.selected_ticker_count <= 0 &&
        tickerRecord.ladder_count <= 0 &&
        tickerRecord.watchlist_count <= 0
      ) {
        // Delete the ticker record
        await tickerRecord.destroy();
        console.log(
          `Ticker ${tickerRecord.ladder_ticker_name} removed as all counts reached zero.`
        );
      } else {
        // Ensure selected_ticker_count does not go below zero
        if (tickerRecord.selected_ticker_count < 0) {
          tickerRecord.selected_ticker_count = 0;
        }
        // Save the updated record
        await tickerRecord.save();
        console.log(
          `Ticker ${tickerRecord.ladder_ticker_name} updated: selected_ticker_count = ${tickerRecord.selected_ticker_count}, ladder_count = ${tickerRecord.ladder_count}, watchlist_count = ${tickerRecord.watchlist_count}.`
        );
      }
    } else {
      console.warn(`No ticker record found with ladder_ticker_id: ${tickerId}`);
    }
  } catch (error) {
    console.error("Error in decrementSelectedStockCount:", error);
    throw error;
  }
};

const incrementSelectedStockCount = async (tickerId, tickerName, price) => {
  try {
    const [tickerRecord, created] = await dd_ticker_with_ladder.findOrCreate({
      where: { ladder_ticker_id: tickerId },
      defaults: {
        ladder_ticker_name: tickerName,
        price,
        watchlist_count: 0, // Initially set to 1
        ladder_count: 0, // Default ladder count
        selected_ticker_count: 1, // Default selected ticker count
      },
    });

    if (!created) {
      // Increment the watchlist_count dynamically
      tickerRecord.selected_ticker_count += 1;
      await tickerRecord.save(); // Save the updated record
    }

    console.log(
      `Watchlist count for ticker ${tickerName} processed successfully!`
    );
  } catch (error) {
    console.error("Error in incrementWatchlistCount:", error);
    throw error;
  }
};

module.exports = {
  getLadderCreationTickers,
  decrementSelectedStockCount,
  incrementSelectedStockCount,
};
