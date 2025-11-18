const { dd_user_activity } = require("../../models/Activity/activityModel");
const { deleteSelectedStock } = require("../../db_query/selectStocksQuery");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_positions } = require("../../models/position/positionModels");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  dd_selected_stocks,
  dd_user_configurations,
  dd_registrations,
} = require("../../util/associations");
const {
  errorResponse,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const {
  getLtpStockListByTokenSymbols,
} = require("../smartAPIs/smartApiFunctions");
const { dd_orders } = require("../../models/order/orderModel");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const {
  dd_ladders_definition,
} = require("../../models/ladder/ladderDefinitationModel");
const {
  dd_orders_trades,
} = require("../../models/ordersTrades/ordersTradesModel");
const ladder = require("../../validation/ladder");
const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op, where } = require("sequelize"); //

const {
  dd_ticker_with_ladder,
} = require("../../models/tickerWithLadder/tickerWithLadderModel");
const { dd_watchlist } = require("../../models/stock/watchListModel");
// const { decrementLadderCount } = require("../ladder/ladderMethods");
const {
  decrementSelectedStockCount,
} = require("../selectedStocks/selectedStockMethods");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { dd_run } = require("../../models/run/runModel");
const { getLatestStockPrice } = require("../stock/stockMethods");
const { removeOrderFromRedisOrderBook } = require("../order/orderBookRedis");
const { create_user_activity } = require("../activity/activityMethods");

const decrementWatchlistCount = async (tickerId, userId, tradingMode) => {
  console.log("Ticker ID and User ID:", tickerId, userId);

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
          `User-specific stock for ticker ${tickerId} removed as all counts reached zero.`
        );
      } else {
        // Ensure watchlist count doesn't go below zero
        if (userStockFind.us_number_of_watchlist < 0) {
          userStockFind.us_number_of_watchlist = 0;
        }
        await userStockFind.save();
        console.log(
          `User-specific stock updated: us_number_of_watchlist = ${userStockFind.us_number_of_watchlist}.`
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

    console.log(`Watchlist count for ticker ${tickerId} updated successfully.`);
  } catch (error) {
    console.error("Error in decrementWatchlistCount:", error);
    throw error;
  }
};

function calculateISINCheckDigit(isinWithoutCheckDigit) {
  let total = 0;
  let reverse = isinWithoutCheckDigit.split("").reverse().join("");

  for (let i = 0; i < reverse.length; i++) {
    let n = parseInt(reverse[i], 36); // Handles both digits and letters
    if (i % 2 === 0) {
      n *= 2;
    }
    if (n > 9) {
      n -= 9;
    }
    total += n;
  }

  return (10 - (total % 10)) % 10; // Modulus 10 check digit
}
const decrementLadderCount = async (tickerId) => {
  try {
    // Find the ticker record in dd_ticker_with_ladder
    const tickerRecord = await dd_ticker_with_ladder.findOne({
      where: { ladder_ticker_id: tickerId },
    });

    if (tickerRecord) {
      // Decrement the ladder count
      tickerRecord.ladder_count -= 1;

      // Check if ladder_count, selected_ticker_count, and watchlist_count are all zero
      if (
        tickerRecord.ladder_count <= 0 &&
        tickerRecord.selected_ticker_count <= 0 &&
        tickerRecord.watchlist_count <= 0
      ) {
        // Delete the ticker record
        await tickerRecord.destroy();
        console.log(
          `Ticker ${tickerRecord.ladder_ticker_name} removed as all counts reached zero.`
        );
      } else {
        // Ensure ladder_count does not go below zero
        if (tickerRecord.ladder_count < 0) {
          tickerRecord.ladder_count = 0;
        }
        // Save the updated record
        await tickerRecord.save();
        console.log(
          `Ticker ${tickerRecord.ladder_ticker_name} updated: ladder_count = ${tickerRecord.ladder_count}, selected_ticker_count = ${tickerRecord.selected_ticker_count}, watchlist_count = ${tickerRecord.watchlist_count}.`
        );
      }
    } else {
      console.warn(`No ticker record found with ladder_ticker_id: ${tickerId}`);
    }
  } catch (error) {
    console.error("Error in decrementLadderCount:", error);
    throw error;
  }
};

const updateLtpViaBroker = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.params.id);

    const securityCodeArrayOfObject = await dd_user_stock.findAll({
      attributes: ["us_ticker_security_code"],
      where: { user_id: userId, isDeleteUserStock: false },
      raw: true,
    });
    let securityCodeList = securityCodeArrayOfObject.map((ele) => {
      return ele.us_ticker_security_code;
    });
    const tickerLtpDetails = await getLtpStockListByTokenSymbols(
      securityCodeList
    );
    console.log("tickerLtpDetails", tickerLtpDetails);
    if (tickerLtpDetails.success == false) {
      return errorResponse(res, 400, tickerLtpDetails.message, {
        description: `${tickerLtpDetails.message}`,
        suggestion:
          "Please try again later or contact support if the issue persists.",
        code: `${tickerLtpDetails.errorCode}`,
      });
    }

    const getltpPrice = await dd_stock.findAll({
      attributes: ["ticker_id", "ticker_price", "ticker_name", "ticker_exchange"],
      where: { ticker_id: securityCodeList },
      raw: true,
    });

    for (const priceItem of getltpPrice) {
      const tickerDetails = { tickerId: priceItem.ticker_id, ticker: priceItem.ticker_name, exchange: priceItem.ticker_exchange }
      const latestPrice = await getLatestStockPrice(tickerDetails);
      if (latestPrice) {
        priceItem.ticker_price = latestPrice;
      }
    }


    const priceMap = getltpPrice.reduce((acc, priceItem) => {
      acc[priceItem.ticker_id] = priceItem.ticker_price;
      return acc;
    }, {});
    tickerLtpDetails.fetched.map(async (ele) => {
      const matchingPrice = priceMap[ele.symbolToken];
      await dd_selected_stocks.update(
        { ss_ltp_provided_by_broker: matchingPrice },
        { where: { ss_reg_id: userId, ss_security_code: ele.symbolToken } }
      );

      await dd_stock.update(
        { ticker_price: matchingPrice },
        {
          where: {
            ticker_id: ele.ticker_id,
            stock_security_code: ele.symbolToken,
          },
        }
      );
    });
    next();
  } catch (error) {
    return errorResponse(res, 500);
  }
};
const getSimulatedCurrentPriceWithTickerAndTickerId = async (
  tickerId,
  userId,
  tradingMode
) => {
  try {
    // Fetch simulated values for the user and ticker list
    let AllRequiredSimulatedValueParameterList = await dd_user_stock.findAll({
      attributes: [
        "us_ticker_id",
        "user_id",
        "us_simulated_price", // Removed duplicate us_ticker_id
      ],
      where: {
        us_ticker_id: tickerId,
        user_id: userId,
        isDeleteUserStock: false,
        trading_mode: tradingMode,
      },
      raw: true,
    });
    if (AllRequiredSimulatedValueParameterList.length == 0) {
      AllRequiredSimulatedValueParameterList = [
        {
          us_ticker_id: tickerId,
          user_id: userId,
          us_simulated_price: null,
        },
      ];
    }
    console.log(
      "here is the AllRequiredSimulatedValueParameterList",
      AllRequiredSimulatedValueParameterList
    );
    // Fetch LTP prices for the ticker list
    const getltpPrice = await dd_stock.findAll({
      attributes: ["ticker_id", "ticker_price","ticker_name","ticker_exchange"],
      where: { ticker_id: tickerId },
      raw: true,
    });

    for (const priceItem of getltpPrice) {
      const tickerDetails = { tickerId: priceItem.ticker_id, ticker: priceItem.ticker_name, exchange: priceItem.ticker_exchange }
      const latestPrice = await getLatestStockPrice(tickerDetails);
      if (latestPrice) {
        priceItem.ticker_price = latestPrice;
      }
    }

    // Create a mapping of ticker_id to ticker_price
    const priceMap = getltpPrice.reduce((acc, priceItem) => {
      acc[priceItem.ticker_id] = priceItem.ticker_price;
      return acc;
    }, {});
    // Combine the results
    const combinedResults = AllRequiredSimulatedValueParameterList.map(
      (item) => {
        if (tradingMode !== "SIMULATION-PAPER") {
          item.us_simulated_price = priceMap[item.us_ticker_id] || "0"
        }
        return {
          ...item, 
          us_ltp_provided_by_broker: priceMap[item.us_ticker_id] || "0", 
        }
      }
    );
    return combinedResults; // Return the combined results
  } catch (error) {
    console.log("Error:", error);
    throw error; // Return an empty array on error
  }
};
const checkCurrentSimulationMode = async (userId) => {
  try {
    const tradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: { reg_id: userId },
      raw: true,
    });
    console.log(
      "AllRequiredSimulatedValueParameterList",
      AllRequiredSimulatedValueParameterList
    );

    return tradingMode;
  } catch (error) {
    console.log("error", error);
  }
};

const resetUserAccountData = async (req, res) => {
  const transaction = await sequelizeInstance.transaction();
  try {
    const userId = parseInt(req.userId);
    const tradingMode = req.current_trading_mode;

    await dd_run.update(
      { Deleted: "yes" },
      {
        where: {
          userId: userId,
        },
        transaction,
      }
    );

    const runDetails = await dd_run.create(
      {
        userId: userId,
        TradingMode: tradingMode,
      },
      { transaction }
    );

    await dd_recent_run.update(
      { recent_run_id: runDetails?.dataValues?.run_id },
      { where: { user_id: userId, trading_mode: tradingMode }, transaction }
    );

    const recent_run = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode },
      raw: true,
      transaction,
    });
    const watchListCount = await dd_watchlist.findAll({
      attributes: ["wl_ticker_id"],
      where: {
        wl_reg_id: userId,
        trading_mode: tradingMode,
        isDeleteWatchList: false,
      },
      raw: true,
      transaction,
    });

    for (let i = 0; i < watchListCount.length; i++) {
      await decrementWatchlistCount(
        watchListCount[i].wl_ticker_id,
        userId,
        tradingMode
      );
    }

    await dd_ladders_implementation.update(
      { isDeleteLadImp: true },
      {
        where: { lad_user_id: userId, lad_trading_mode: tradingMode },
        transaction,
      }
    );

    await dd_ladders_definition.update(
      { isDeleteLadDef: true },
      { where: { lad_definition_user_id: userId }, transaction }
    );

    await dd_orders.update(
      { isDeletedOrders: true },
      {
        where: { order_user_id: userId, order_trading_mode: tradingMode },
        transaction,
      }
    );

    await dd_trades.update(
      { isDeleteTrade: true },
      {
        where: { trade_user_id: userId, trade_trading_mode: tradingMode },
        transaction,
      }
    );

    await dd_positions.update(
      { isDeletedPosition: true },
      {
        where: { postn_user_id: userId, postn_trading_mode: tradingMode },
        transaction,
      }
    );

    await dd_user_activity.update(
      { isDeleteUserActivity: true },
      {
        where: { act_user_id: userId, activity_trading_mode: tradingMode },
        transaction,
      }
    );

    // get all orders from radis of that user of realtime
    const orderList = await dd_orders.findAll({
      where: {
        order_status: "OPEN",
        order_user_id: userId,
        isDeletedOrders: false,
        order_trading_mode: tradingMode
      }
    });

    // iterate over all the orders
    for (const order of orderList) {
      if (tradingMode == "REALTIME-PAPER") {
        try {
          await removeOrderFromRedisOrderBook(order.order_id);
        } catch (error) {
          const userId = convertToUnits(req.params.id);
          await create_user_activity(
            "Error in removing order from order book",
            userId,
            null,
            { error: error.message },
            "Logging Bugs",
            4,
            null,
            res
          );
        }
      }
    }

    const updateUserStock = await dd_user_stock.update(
      { isDeleteUserStock: true },
      { where: { user_id: userId, trading_mode: tradingMode }, transaction }
    );
    console.log("here is the update user stock: ", updateUserStock);

    await dd_watchlist.update(
      { isDeleteWatchList: true },
      { where: { wl_reg_id: userId, trading_mode: tradingMode }, transaction }
    );

    await deleteSelectedStock({ ss_reg_id: userId, trading_mode: tradingMode });

    await dd_user_account_details.update(
      { isAccountDetailsDeleted: true },
      {
        where: { account_user_id: userId, account_trading_mode: tradingMode },
        transaction,
      }
    );

    const isCreated = await dd_user_account_details.create(
      {
        account_funds_in_play: 1000000,
        account_cash_left: 1000000,
        account_cash_deposit: 1000000,
        account_unallocated_cash: 1000000,
        account_cash_for_new_ladders: 1000000,
        account_cash_left_in_ladders: 0.0,
        account_cash_needed_for_active_ladders: 0.0,
        account_extra_cash_left: 0.0,
        account_extra_cash_generated: 0.0,
        account_unsold_stocks_cash_gain: 0.0,
        account_cash_needed_for_inactive_ladders: 0.0,
        account_selected_tickers_count: 0,
        account_active_ladders_count: 0,
        account_inactive_ladders_count: 0,
        account_open_orders_count: 0,
        account_realized_profit: 0.0,
        account_user_id: userId,
        recent_run: recent_run?.recent_run_id,
        account_trading_mode: tradingMode,
      },
      { transaction }
    );

    // console.log("isUpdated", isUpdated);

    await dd_registrations.update(
      { reg_trading_status: false },
      { where: { reg_id: userId }, transaction }
    );
    await transaction.commit();
    return successResponse(res, 200, "Data deleted succesfully");
  } catch (error) {
    console.log("error", error);
    await transaction.rollback();
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, err.message),
      req.url
    );
  }
};
const decrementLaddersAndWatchlistForUserStocks = async (userId) => {
  try {
    // Step 1: Fetch the number of ladders and watchlists grouped by stock for the user
    const numberOfLaddersAndWatchlistsByStock = await dd_user_stock.findAll({
      attributes: [
        "us_ticker_id", // Replace with your actual stock identifier column
        [
          Sequelize.fn("COUNT", Sequelize.col("us_number_of_ladder")),
          "number_of_ladder",
        ],
        [
          Sequelize.fn("COUNT", Sequelize.col("us_number_of_watchlist")),
          "number_of_watchlist",
        ],
      ],
      where: { user_id: userId, isDeleteUserStock: false }, // Filtering by user ID
      group: ["us_ticker_id"], // Grouping by stock
      raw: true, // Optional: to return plain objects
    });

    console.log(
      "Number of ladders and watchlists grouped by stock:",
      numberOfLaddersAndWatchlistsByStock
    );

    // Step 2: Decrement the ladders and watchlists in the dd_stock table for each stock
    for (const stock of numberOfLaddersAndWatchlistsByStock) {
      const { us_ticker_id, number_of_ladder, number_of_watchlist } = stock;

      console.log(
        `Decrementing ${number_of_ladder} ladders and ${number_of_watchlist} watchlists for stock_id: ${us_ticker_id}`
      );

      // Decrement ladders
      const decrementLaddersResult = await dd_stock.decrement(
        "number_of_ladder",
        {
          by: number_of_ladder,
          where: {
            ticker_id: us_ticker_id,
            number_of_ladder: { [Sequelize.Op.gt]: 0 }, // Check that number_of_ladder > 0
          },
        }
      );

      console.log(
        `Decrement ladders result for stock_id ${us_ticker_id}:`,
        decrementLaddersResult
      );

      // Decrement watchlists
      const decrementWatchlistsResult = await dd_stock.decrement(
        "number_of_watchlist",
        {
          by: number_of_watchlist,
          where: {
            ticker_id: us_ticker_id,
            number_of_watchlist: { [Sequelize.Op.gt]: 0 },
          },
        }
      );

      console.log(
        `Decrement watchlists result for stock_id ${us_ticker_id}:`,
        decrementWatchlistsResult
      );

      // Step 3: Check if the row has both `number_of_ladder` and `number_of_watchlist` as 0
      const stockData = await dd_stock.findOne({
        attributes: ["number_of_ladder", "number_of_watchlist"],
        where: { ticker_id: us_ticker_id },
        raw: true,
      });

      if (
        stockData &&
        stockData.number_of_ladder === 0 &&
        stockData.number_of_watchlist === 0
      ) {
        console.log(
          `Deleting row for stock_id ${us_ticker_id} as ladders and watchlists are both 0.`
        );

        await dd_stock.destroy({
          where: { ticker_id: us_ticker_id },
        });

        console.log(`Row for stock_id ${us_ticker_id} deleted.`);
      }
    }

    console.log("Ladder and watchlist decrements completed for all stocks.");
  } catch (error) {
    console.error("Error in decrementing ladders and watchlists:", error);
    throw error;
  }
};

const fetchLadderQuantity = async (ladId) => {
  try {
    const ladderDetails = await dd_ladders_implementation.findByPk(ladId, {
      attributes: ["lad_current_quantity"],
      raw: true,
    });
    return convertToUnits(ladderDetails.lad_current_quantity);
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching ladder quantity."
      ),
      req.url
    );
  }
};
const generateRandomPrice = async (min, max) => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};
const generateRandomNumericCode = async (length) => {
  const digits = "0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += digits.charAt(Math.floor(Math.random() * digits.length));
  }
  return result;
};
const generateDummyUSAISIN = async () => {
  const countryCode = "US"; // USA ISIN always starts with 'US'

  // Generate random 9-character alphanumeric NSIN (National Securities Identifying Number)
  const nsin = Array.from({ length: 9 }, () =>
    Math.floor(Math.random() * 10)
  ).join("");

  // Combine the country code and NSIN
  const isinWithoutCheckDigit = countryCode + nsin;

  // Calculate the check digit
  const checkDigit = calculateISINCheckDigit(isinWithoutCheckDigit);

  // Complete ISIN by adding the check digit
  const isin = isinWithoutCheckDigit + checkDigit;

  return isin;
};

const getCurrentPrice = async (tickerId, userId, tradingMode) => {
  try {
    if (tradingMode == "SIMULATION-PAPER") {
      const tickerCurrentPrice = await dd_user_stock.findOne({
        attributes: ["us_simulated_price"],
        where: {
          us_ticker_id: tickerId,
          user_id: userId,
          isDeleteUserStock: false,
          us_simulated_price: { [Op.ne]: null },
        },
        raw: true,
      });
      console.log("here is the tickerCurrentPrice222", tickerCurrentPrice);

      return tickerCurrentPrice?.us_simulated_price ?? null;
    } else {
      const tickerCurrentPrice = await dd_stock.findOne({
        attributes: ["ticker_price"],
        where: { ticker_id: tickerId },
      });
      console.log(
        "here is the tickerCurrentPrice",
        tickerId,
        tickerCurrentPrice.ticker_price
      );
      return tickerCurrentPrice.ticker_price;
    }
  } catch (error) {
    throw error;
  }
};
// getSimulatedCurrentPriceWithTickerAndTickerId(9885, 1653, "REALTIME-PAPER");

module.exports = {
  generateRandomPrice,
  generateRandomNumericCode,
  generateDummyUSAISIN,
  updateLtpViaBroker,
  resetUserAccountData,
  checkCurrentSimulationMode,
  getSimulatedCurrentPriceWithTickerAndTickerId,
  fetchLadderQuantity,
  getCurrentPrice,
};
