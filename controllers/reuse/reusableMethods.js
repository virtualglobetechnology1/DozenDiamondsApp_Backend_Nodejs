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
const { dd__run, dd_run } = require("../../models/run/runModel");

const decrementWatchlistCount = async (tickerId, userId) => {
  console.log("Ticker ID and User ID:", tickerId, userId);

  try {
    // Handle user-specific stock (dd_user_stock)
    const userStockFind = await dd_user_stock.findOne({
      where: { us_ticker_id: tickerId, user_id: userId },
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
const findTickerPriceByLadIdFromDB = async (lad_user_id, lad_id) => {
  try {
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_user_id: lad_user_id,
        lad_id: lad_id,
      },
    });

    const selectedTickerDetails = await dd_stock.findOne({
      where: {
        ticker_id: ladderDetails.lad_ticker_id,
      },
      raw: true,
    });
    const currentPrice = convertToCurrency(selectedTickerDetails.ticker_price);
    return currentPrice;
  } catch (err) {}
};
const updateLtpViaBroker = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.params.id);

    const securityCodeArrayOfObject = await dd_user_stock.findAll({
      attributes: ["us_ticker_security_code"],
      where: { user_id: userId },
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
      attributes: ["ticker_id", "ticker_price"],
      where: { ticker_id: securityCodeList },
      raw: true,
    });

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
  tickerIdList,
  userId
) => {
  try {
    // Fetch simulated values for the user and ticker list
    const AllRequiredSimulatedValueParameterList = await dd_user_stock.findAll({
      attributes: [
        "us_ticker_id",
        "user_id",
        "us_simulated_price", // Removed duplicate us_ticker_id
      ],
      where: { us_ticker_id: tickerIdList, user_id: userId , isDeleteUserStock:false},
      raw: true,
    });

    // Fetch LTP prices for the ticker list
    const getltpPrice = await dd_stock.findAll({
      attributes: ["ticker_id", "ticker_price"],
      where: { ticker_id: tickerIdList },
      raw: true,
    });

    // Create a mapping of ticker_id to ticker_price
    const priceMap = getltpPrice.reduce((acc, priceItem) => {
      acc[priceItem.ticker_id] = priceItem.ticker_price;
      return acc;
    }, {});

    // Combine the results
    const combinedResults = AllRequiredSimulatedValueParameterList.map(
      (item) => ({
        ...item, // Spread the properties from the first query
        us_ltp_provided_by_broker: priceMap[item.us_ticker_id] || null, // Match price using the map
      })
    );

    return combinedResults; // Return the combined results
  } catch (error) {
    console.log("Error:", error);
    return []; // Return an empty array on error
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
  try {
    const userId = parseInt(req.params.id);
    const tradingMode = req.current_trading_mode

    console.log("userId", tradingMode);

    // await dd_recent_run.increment(
    //   { recent_run_id: 1 }, 
    //   {
    //     where: {
    //       user_id: userId,
    //       trading_mode: tradingMode,
    //     },
    //   }
    // )


  await dd_run.update({ Deleted: "yes"},{
        where: {
          userId: userId
          // TradingMode: tradingMode
        }
      })
    
    const runDetails = await dd_run.create({
      userId: userId,
      TradingMode: tradingMode
    })


    const updateRecentRun  = await dd_recent_run.update({recent_run_id:runDetails?.dataValues?.run_id},({where:{
      user_id:userId,
      trading_mode:tradingMode
    }}))

    //update ladder count ,watchlist count and selected stock count dd_ticker_with_ladder

    //find ladder count
    // const ladderCount = await dd_ladders_implementation.findAll({
    //   attributes: ["lad_ticker_id"],
    //   where: { lad_user_id: userId },
    //   raw: true,          
    // });

    // const ssCount = await dd_user_stock.findAll({
    //   attributes: ["us_ticker_id"],
    //   where: { user_id: userId },
    //   raw: true,
    // });
    const watchListCount = await dd_watchlist.findAll({
      attributes: ["wl_ticker_id"],
      where: { wl_reg_id: userId },
      raw: true,
    });
    //update in dd_ticker_with_ladder
    // for (let i = 0; i < ladderCount.length; i++) {
    //   await decrementLadderCount(ladderCount[i].lad_ticker_id);
    // }
    // for (let i = 0; i < ssCount.length; i++) {
      // await decrementSelectedStockCount(ssCount[i].us_ticker_id);
    // }
    for (let i = 0; i < watchListCount.length; i++) {
      await decrementWatchlistCount(watchListCount[i].wl_ticker_id, userId);
    }
    // delete ladder data
    // const ladderDetails = await dd_ladders_implementation.findAll({where:{ lad_user_id: userId , lad_trading_mode:tradingMode }})
    //     await dd_ladders_implementation.destroy({
    //   where: { lad_user_id: userId, lad_trading_mode: tradingMode },
    // });


  
    const updateladImp = await dd_ladders_implementation.update({isDeleteLadImp:true},{where:{ lad_user_id: userId, lad_trading_mode: tradingMode }})

  console.log("updateladImp",updateladImp)
 
    //  await dd_ladders_implementation.destroy({ where: { lad_user_id: userId , lad_trading_mode:tradingMode }}, returning: true);
   
   
     
    // await dd_ladders_definition.destroy({
    //   where: { lad_definition_user_id: userId },
    // });

    await dd_ladders_definition.update({isDeleteLadDef:true},{ where: { lad_definition_user_id: userId }})
    //delete order trade data
    // await dd_orders_trades.destroy({ where: { ot_user_id: userId ,ot_trading_mode:tradingMode == 'SIMULATION-PAPER' ? 'SIMULATION':'REAL-TIME' } });

    // await dd_orders_trades.update({recent_run:recentRun?.dataValues?.recent_run_id ,isDeletedOrderTrades:true},{ where: { ot_user_id: userId ,ot_trading_mode:tradingMode == 'SIMULATION-PAPER' ? 'SIMULATION':'REAL-TIME' }})
    //delete order data
    // await dd_orders.destroy({ where: { order_user_id: userId , order_trading_mode :tradingMode} });

    await dd_orders.update({isDeletedOrders:true},{ where: { order_user_id: userId , order_trading_mode :tradingMode}})

    //delete trade
    // await dd_trades.destroy({ where: { trade_user_id: userId , trade_trading_mode:tradingMode} });

    await dd_trades.update({isDeletedTrade:true},{ where: { trade_user_id: userId , trade_trading_mode:tradingMode}} )
    //delete position
    // await dd_positions.destroy({ where: { postn_user_id: userId , postn_trading_mode:tradingMode } });

    await dd_positions.update({ isDeletedPosition:true,postn_cash_gain:0},{ where: { postn_user_id: userId , postn_trading_mode:tradingMode } })
    //delete user activity
    // await dd_user_activity.destroy({ where: { act_user_id: userId } });

    await dd_user_activity.update({isDeleteUserActivity:true},{ where: { act_user_id: userId }})
    //delete selected stocks

    // Example usage
    // await decrementLaddersAndWatchlistForUserStocks(userId);

    // await dd_user_stock.destroy({ where: { user_id: userId } });

    await dd_user_stock.update({isDeleteUserStock:true, us_simulated_price:0},{ where: { user_id: userId } })


    // await dd_watchlist.destroy({ where: { wl_reg_id: userId } });

    await dd_watchlist.update({isDeleteWatchList:true},{ where: { wl_reg_id: userId } } )

    await deleteSelectedStock({ ss_reg_id: userId });
    //update trading status
    const isUpdated = await dd_user_account_details.update(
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
      },
      { where: { account_user_id: userId } }
    );
  
    console.log("isUpdated", isUpdated);
  
    await dd_registrations.update(
      { reg_trading_status: false },
      { where: { reg_id: userId } }
    );
   
    return successResponse(res, 200, "Data deleted succesfully", isUpdated);
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500);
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
      where: { user_id: userId }, // Filtering by user ID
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
    return { status: false, error: error };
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
        where: { us_ticker_id: tickerId, user_id: userId },
      });

      return tickerCurrentPrice.us_simulated_price;
    } else {
      //for angle one
      // const tickerDetails = await dd_ticker_list.findOne({ attributes: ["ticker_security_code"], where: { ticker_id: tickerId }, raw: true })
      // const tickerCurrentPrice = await getLtpStockListByTokenSymbols([tickerDetails.ticker_security_code])
      // return tickerCurrentPrice.fetched[0].ltp
      const tickerCurrentPrice = await dd_stock.findOne({
        attributes: ["ticker_price"],
        where: { ticker_id: tickerId },
      });

      return tickerCurrentPrice.ticker_price;
    }
  } catch (error) {
    return { status: false, error: error };
  }
};

module.exports = {
  findTickerPriceByLadIdFromDB,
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
