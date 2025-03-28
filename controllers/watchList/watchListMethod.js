const { Op } = require("sequelize");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { findNameAndExchange } = require("../ladder/ladderMethods");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const {
  updatePrevClosePriceInDDStockTbl,
} = require("../smartAPIs/smartApiFunctions");
const { restartSocketQueue } = require("../../src/queue");

const incrementWatchListCount = async (
  tickerId,
  tickerName,
  price,
  userId,
  securityCode,
  ss_isin_no,
  ss_exchange,
  trading_mode
) => {
  try {
    console.log("here is the incrementWatchListCount");
    // Check for the stock in the dd_user_stock table
    let userStockFind = await dd_user_stock.findOne({
      where: {
        us_ticker_id: tickerId,
        user_id: userId,
        isDeleteUserStock: false,
        trading_mode: trading_mode,
      },
    });

    if (!userStockFind) {
      // If user stock does not exist, create a new record
      userStockFind = await dd_user_stock.create({
        us_ticker_id: tickerId,
        us_ticker: tickerName,
        user_id: userId,
        us_ticker_security_code: securityCode,
        us_ticker_isin_no: ss_isin_no,
        us_ticker_exchange: ss_exchange,
        us_simulated_price: price,
        us_number_of_watchlist: 1, // Initial value
        trading_mode: trading_mode,
      });

      const recentRun = await dd_recent_run.findOne({
        where: { user_id: userId, trading_mode: trading_mode },
      });

      await dd_user_stock.update(
        { recent_run: recentRun?.dataValues?.recent_run_id },
        { where: { user_id: userId, us_id: userStockFind?.dataValues?.us_id } }
      );
    } else {
      // Increment watchlist count if the record exists
      await dd_user_stock.increment("us_number_of_watchlist", {
        by: 1,
        where: {
          us_ticker_id: tickerId,
          user_id: userId,
          trading_mode: trading_mode,
        },
      });
    }

    // Check for the stock in the dd_stock table
    let watchListFind = await dd_stock.findOne({
      where: { ticker_id: tickerId },
    });
    const stockDetails = await findNameAndExchange(tickerId);

    console.log("stockDetails733",typeof stockDetails.ticker_issuer_name);
    

    if (!watchListFind) {
      // If stock does not exist, create a new record
      watchListFind = await dd_stock.create({
        ticker_name: tickerName,
        ticker_id: tickerId,
        ticker_price: price,
        ticker_exchange: stockDetails.ticker_exchange,
        stock_security_code: stockDetails.ticker_security_code,
        stock_isin_no: stockDetails.ticker_isin_no,
        number_of_watchlist: 1, // Initial value
        stock_issuer_name: stockDetails.ticker_issuer_name,
      });
      await restartSocketQueue.add({ userId });
    } else {
      // Increment watchlist count if the record exists
      
      
     watchListFind = await dd_stock.update(
        {
          ticker_exchange: stockDetails.ticker_exchange,
          stock_security_code: stockDetails.ticker_security_code,
          stock_isin_no: stockDetails.ticker_isin_no,
          stock_issuer_name: stockDetails.ticker_issuer_name,
        },
        {
          where: {
            ticker_id: tickerId,
            [Op.or]: [
              { ticker_exchange: null },
              { stock_security_code: null },
              { stock_isin_no: null },
              { stock_issuer_name: null },
            ],
          },
        }
      );

      console.log("watchListFind", watchListFind);
      await dd_stock.increment("number_of_watchlist", {
        by: 1,
        where: { ticker_id: tickerId },
      });
    }

    await updatePrevClosePriceInDDStockTbl(
      stockDetails.ticker_security_code,
      stockDetails.ticker_exchange
    );

    console.log(
      ` Watchlist count for ticker ${tickerName} updated successfully!`
    );
  } catch (error) {
    console.error("Error in incrementWatchListCount:", error);
    throw error;
  }
};

const decrementWatchlistCount = async (tickerId, userId, tradingMode) => {
  console.log("Ticker ID and User ID:", tickerId, userId, tradingMode);

  try {
    // Handle user-specific stock (dd_user_stock)
    const userStockFind = await dd_user_stock.findOne({
      where: {
        us_ticker_id: tickerId,
        user_id: userId,
        isDeleteUserStock: false,
        trading_mode: tradingMode,
      },
    });

    if (userStockFind) {
      // Decrement user watchlist count
      await dd_user_stock.decrement("us_number_of_watchlist", {
        by: 1,
        where: { us_ticker_id: tickerId, user_id: userId },
      });
      await userStockFind.reload();
      // Check if both counts are zero
      if (
        userStockFind.us_number_of_ladder == 0 &&
        userStockFind.us_number_of_watchlist == 0
      ) {
        await userStockFind.destroy();
        console.log(
          `  User-specific stock for ticker ${tickerId} removed as all counts reached zero.`
        );
      } else {
        // Ensure watchlist count doesn't go below zero
        if (userStockFind.us_number_of_watchlist < 0) {
          userStockFind.us_number_of_watchlist = 0;
        }
        await userStockFind.save();
        console.log(
          ` User-specific stock updated: us_number_of_watchlist = ${userStockFind.us_number_of_watchlist}.`
        );
      }
    }

    // Handle global stock (dd_stock)
    const watchListFind = await dd_stock.findOne({
      where: { ticker_id: tickerId },
    });
    console.log("watchListFind", watchListFind);

    if (watchListFind) {
      // Decrement global watchlist count
      await dd_stock.decrement("number_of_watchlist", {
        by: 1,
        where: { ticker_id: tickerId },
      });
      await watchListFind.reload();
      // Check if both counts are zero
      if (
        watchListFind?.number_of_ladder == 0 &&
        watchListFind?.number_of_watchlist == 0
      ) {
        await watchListFind.destroy();
        console.log(
          `Global stock ${watchListFind.ticker_name} removed as all counts reached zero.`
        );
      } else {
        // Ensure watchlist count doesn't go below zero
        if (watchListFind.number_of_watchlist < 0) {
          watchListFind.number_of_watchlist = 0;
        }
        await watchListFind.save();
        console.log(
          `Global stock updated: number_of_watchlist = ${watchListFind.number_of_watchlist}.`
        );
      }
    }

    console.log("Watchlist count for ticker ${tickerId} updated successfully.");
  } catch (error) {
    console.error("Error in decrementWatchlistCount:", error);
    throw error;
  }
};

module.exports = { incrementWatchListCount, decrementWatchlistCount };
//new code
