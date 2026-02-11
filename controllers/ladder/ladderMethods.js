const {
  errorResponse,
  successResponse,
  NotFoundError,
  InternalServerError,
  BadRequestError,
} = require("../errorhandler/responseHandler");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");

const {
  createOrder,
  executeOrderForSimulation,
  fetchAllOpenOrder,
  fetchAllOpenOrderOfLadder,
  createRealCashHoldingOrder,
  cancelSimulatedOrder,
  cancelGTTRealOrder,
  cancelRealOrder,
  handleLimitOrders,
} = require("../order/orderMethods");
const { dd_registrations } = require("../../util/associations");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const {
  updateOrdersTradeStatusParameters,
  updateOrdersTradePerformanceParameters,
  updateOrdersTradeRelationParameters,
  createOrderTrades,
} = require("../orderTrade/orderTradeMethods");
const { createTrade } = require("../trade/tradeMethods");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const { checkOrderCreated } = require("../cronScheduler/cronController");
const { dd_watchlist } = require("../../models/stock/watchListModel");
const {
  dd_ticker_with_ladder,
} = require("../../models/tickerWithLadder/tickerWithLadderModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const {
  sendOrderCreatedMessage,
  sendWhatsAppMessage,
} = require("../../helpers/whatsApp/whatsAppApiHelper");
const {
  sendWhatsAppMessageToUser,
} = require("../whatsApp/whatsAppApiController");
const { angelOneFundsAndMarginsMethod } = require("../brokerApis/angelOneApis/angelOneMethods");
const { dd_broker } = require("../../models/broker/brokerModel");
const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketService");
const { cashHoldingOrder } = require("../order/cashNeededholding");
const { Sequelize, Op } = require("sequelize");
const { create_user_activity } = require("../activity/activityMethods");
const TradingService = require("../../broker/tradingService");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_subscription_plans } = require("../../models/subscriptionPlan/ddSubscriptionPlanModels");
const { dd_subscriptions } = require("../../models/transactions/ddSubscribtionModel");
const moment = require('moment');
const { getUserSimulatedPrice, getLatestStockPrice } = require("../stock/stockMethods");
const { removeOrderFromRedisOrderBook, addOrderInRedisOrderBook } = require("../order/orderBookRedis");
const { checkWithPrice } = require("../order/orderGenerationMethods");
const { dd_trades } = require("../../models/trade/tradeModels");
const { handleLimitOrdersValidations } = require("../order/orderValidationMethods");
const { deleteDeactivateAndChangeStatusOfLadderToModified, createNewTrades, updateRecentTradeIdInLadder } = require("../splitOrder/spiltOrder");
const { razorpayTransaction } = require("../../models/subscription/razorPayTransaction");
const { validateInitialOrderCreationTime } = require("../../helpers/validators");

const updateLadderParameters = async (
  ladId,
  userId,
  requestParameterToUpdate
) => {
  try {
    const isRequestedParametersUpdated = await dd_ladders_implementation.update(
      requestParameterToUpdate,
      { where: { lad_id: ladId, lad_user_id: userId } }
    );
    if (isRequestedParametersUpdated == null) {
      return { status: false, message: "No ladder found", statusCode: 400 };
    }
    if (isRequestedParametersUpdated[0] == 0) {
      return { status: false, message: "Already Updated", statusCode: 400 };
    }
    return {
      status: true,
      message: "Requested parameters updated succesfully",
      statusCode: 200,
    };
  } catch (error) {
    return error;
  }
};
const fetchLadderDetailsByLadderId = async (ladderId) => {
  try {
    const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
      raw: true,
    });
    return ladderDetails;
  } catch (error) {
    return error;
  }
};
const createLadderName = async (userId, tickerId) => {
  try {
    let count = await dd_ladders_implementation.count({
      where: {
        lad_user_id: userId,
        lad_ticker_id: tickerId,
        lad_deleted: 0,
        isDeleteLadImp: false,
      },
    });
    count += 1;
    const laddername = String(count).padStart(3, "0");
    return laddername;
  } catch (error) {
    return error;
  }
};

const findCurrentPrice = async (tickerId, userId, tradingMode) => {
  try {
    if (tradingMode == "SIMULATION-PAPER") {
      const price = await getUserSimulatedPrice(tickerId, userId);
      return String(price || 0);
    } else {
      const stockDetails = await dd_stock.findOne({ where: { ticker_id: tickerId }, raw: true });
      const tickerDetails = { tickerId: tickerId, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
      const price = await getLatestStockPrice(tickerDetails);
      return String(price || 0);
    }
  } catch (error) {
    return { status: false, error: error };
  }
};
const transformedLadderData = async (ladderDetails) => {
  try {
    const transformedData = {};

    // Use for...of loop to handle async operations correctly
    for (const ladder of ladderDetails) {
      if (transformedData[ladder.lad_ticker_id]) {
        transformedData[ladder.lad_ticker_id].ladder_data.push(ladder);
      } else {
        let currentPrice = await findCurrentPrice(
          ladder.lad_ticker_id,
          ladder.lad_user_id,
          ladder.lad_trading_mode
        );
        transformedData[ladder.lad_ticker_id] = {
          stock_name: ladder.lad_ticker,
          stock_exchange: ladder.lad_exchange,
          current_price: currentPrice,
          ladder_data: [ladder],
        };
      }
    }

    return transformedData;
  } catch (error) {
    return error;
  }
};
const fetchAllActiveLadder = async (userId, tradingMode) => {
  try {
    const allActiveladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_trading_mode: tradingMode,
        lad_initial_buy_executed: 0,
        lad_deleted: 0,
        isDeleteLadImp: false,
      },
      raw: true,
    });
    console.log("FetchallActiveladderList", allActiveladderList);
    return allActiveladderList;
  } catch (error) {
    throw error;
  }
};
const fetchOnlyAllActiveLadder = async (userId, tradingMode) => {
  try {
    const allActiveladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_trading_mode: tradingMode,
        lad_deleted: 0,
        isDeleteLadImp: false,
      },
      raw: true,
    });
    console.log("allActiveladderList", allActiveladderList);
    return allActiveladderList;
  } catch (error) {
    return error;
  }
};
const fetchAllActiveLaddersWhoseInitialBuyisExecyted = async (
  userId,
  tradingMode
) => {
  try {
    console.log("here is the userId ", userId);
    console.log("here is the tradingMode", tradingMode);
    const allActiveladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_trading_mode: tradingMode,
        lad_initial_buy_executed: 1,
        lad_deleted: 0,
        isDeleteLadImp: false,
      },
      raw: true,
    });
    return allActiveladderList;
  } catch (error) {
    console.error(
      "here is the error in the fetchAllActiveLaddersWhoseInit",
      error
    );
    throw error;
  }
};

const handleStartTradingMode = async (
  ladderStartTradingStatus,
  userId,
  tradingMode,
  res,
  req,
  isTradingActivated
) => {
  // performance.mark("start");
  try {
    //update
    await dd_registrations.update(
      { reg_trading_status: ladderStartTradingStatus },
      { where: { reg_id: userId }, raw: true }
    );
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: userId },
      raw: true,
    });
    // fetching all active ladders where initial buy executed is false
    const allActiveLadderList = await fetchAllActiveLadder(userId, tradingMode);
    if (
      allActiveLadderList.length === 0 &&
      userDetails.reg_trading_status == true
    ) {
      // only active ladders are there no initial buy return trading start true
      if (allActiveLadderList.length === 0) {
        const activeLadderList = await fetchOnlyAllActiveLadder(
          userId,
          tradingMode
        );

        if (activeLadderList.length != 0) {
          return successResponse(
            res,
            200,
            "Trading status updated successfully 123"
          );
        }
      }
      throw new BadRequestError("The server could not understand the request because no active ladders were found.");
    }

    for (const ladder of allActiveLadderList) {
      const openOrder = await dd_orders.findOne({
        attributes: ["order_id"],
        where: {
          order_type: "BUY",
          order_status: "OPEN",
          isDeletedOrders: false,
          order_ladder_id: ladder.lad_id,
          order_follow_up: { [Op.ne]: "Cash_holding_order" }
        },
        raw: true
      });

      if (openOrder) { // to make sure that if any initial fomo order exist
        continue;
      }

      const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } = cashHoldingOrder(convertToCurrency(ladder.lad_cash_needed), convertToCurrency(ladder.lad_initial_buy_price));
      console.log("actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice", actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice);

      let orderObject = {
        order_type: "BUY",
        order_status: "OPEN",
        order_ladder_name: ladder.lad_name,
        order_user_id: userId,
        order_position_id: null,
        order_ladder_id: ladder.lad_id,
        order_automated: 1,
        order_open_price: ladder.lad_initial_buy_price,
        order_trading_mode: tradingMode,
        order_units: ladder.lad_initial_buy_quantity,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: ladder.lad_exchange,
        order_ticker_id: ladder.lad_ticker_id,
        order_stock_name: ladder.lad_ticker,
        isDeletedOrders: false,
        cumulative_executed_orders: 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };

      let holdingOrderDetails = {
        order_type: "BUY",
        order_status: "OPEN",
        order_ladder_name: ladder.lad_name,
        order_user_id: userId,
        order_position_id: null,
        order_ladder_id: ladder.lad_id,
        order_automated: 1,
        order_open_price: actualLowerBuyOrderPrice,
        order_trading_mode: tradingMode,
        order_units: unitsToBuyAtLowerPrice,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: ladder.lad_exchange,
        order_ticker_id: ladder.lad_ticker_id,
        order_stock_name: ladder.lad_ticker,
        order_follow_up: "Cash_holding_order",
        isDeletedOrders: false,
        cumulative_executed_orders: 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      }

      if (tradingMode == "REALTIME-PAPER") {
        const stockDetails = await dd_stock.findOne({ where: { ticker_id: ladder.lad_ticker_id }, raw: true });
        const tickerDetails = { tickerId: ladder.lad_ticker_id, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
        const checkTickerPrice = await getLatestStockPrice(tickerDetails);

        if (!checkTickerPrice) {
          return res.status(200).json({ message: "Waiting for order..." });
        }
      }

      //create order
      let orderDetails = [];
      if (tradingMode == "REAL") {
        const isOrderCreationTime = validateInitialOrderCreationTime();
        if (isOrderCreationTime) {
          const options = { isInitialBuy: true }
          orderDetails = await createRealTradingOrder(orderObject, options);
          try {
            await createRealCashHoldingOrder(holdingOrderDetails);
          } catch (error) {
            await create_user_activity(
              `Error occurred for user while connecting angelone websocket: ${orderObject.order_user_id}`,
              orderObject.order_user_id,
              null,
              { error: error.message },
              "Logging Bugs",
              4,
              null
            );
          }
        } else {
          continue;
        }
      } else {
        orderDetails = await createOrder(orderObject, tradingMode, true);
      }

      // sendWhatsAppMessage("918956757529",orderObject)
      let orderTradeObject = {
        ot_order_type: "BUY",
        ot_order_status: "OPEN",
        ot_user_id: userId,
        ot_position_id: null,
        ot_ladder_id: ladder.lad_id,
        ot_automated: 1,
        ot_trade_execution_price: null,
        ot_trading_mode: tradingMode,
        ot_trade_units: 0,
        ot_order_units: ladder.lad_initial_buy_quantity,
        ot_trade_order_units: ladder.lad_initial_buy_quantity,
        ot_trade_buy_price: ladder.lad_initial_buy_price,
        ot_order_closed_units: 0,
        ot_cash_gain: 0,
        ot_realized_profit: 0,
        ot_exchange: ladder.lad_exchange,
      };
      if (orderDetails.createOrderList.length != 0) {
        orderTradeObject.ot_order_id = orderDetails.createOrderList[0].order_id;
        //create entry in orders-trades tabel
        await createOrderTrades(orderTradeObject, tradingMode, res);
      }


      //send openOrder list to executeOrderForSimulation
      if (tradingMode !== "REAL" && tradingMode !== "REALTIME-PAPER") {
        //find all open order and send it to handle executeOrderForSimulation
        const openOrderList = !isTradingActivated
          ? await fetchAllOpenOrder(userId, tradingMode)
          : await fetchAllOpenOrderOfLadder(
            userId,
            tradingMode,
            ladder.lad_id,
            ladder.lad_ticker_id,
            res
          );
        const initialBuy = true;
        console.log("openOrderList_____________________", openOrderList)

        await executeOrderForSimulation(
          openOrderList.orderList,
          initialBuy,
          res,
          userId,
          tradingMode
        );
      }
    }
    successResponse(res, 200, "Trading status updated successfully");
  } catch (error) {
    console.log("error in start trading mode", error);
    throw error;
  }
};

const handleStopTradingMode = async (
  ladderStartTradingStatus,
  userId,
  userCurrentTradingMode,
  res
) => {
  try {
    //Close all automated trades
    // await closeAllAutomatedTrades(userId);
    //update
    await dd_registrations.update(
      { reg_trading_status: ladderStartTradingStatus },
      { where: { reg_id: userId }, raw: true }
    );
    return successResponse(res, 200, "ladder-trading-status updated to false");
  } catch (error) {
    return errorResponse(res, 500);
  }
};
const findNameAndExchange = async (tickerId) => {
  try {
    const symbolDetails = await dd_ticker_list.findByPk(tickerId, {
      raw: true,
    });
    console.log("here is the symbolDetails ", symbolDetails);
    if (symbolDetails.ticker_instrument == "AMXIDX") {
      console.log("hello from the if block");
      symbolDetails.ticker_isin_no = "NOISINO";
    }
    console.log("outside the if block with the statement ", symbolDetails);
    return symbolDetails;
  } catch (error) {
    console.log("here is the error ", error);

    return { status: false, error: error, statuCode: 500 };
  }
};

const updateExtraCashLeftFromLadders = async () => {
  try {
    let laddersToUpdate = []; // Array to hold ladder IDs and their new extra cash values
    let totalLadderExtraCashLeft = 0; // Variable to track the total extra cash processed
    let remainingCash = extraCashLeftToBeUtilized; // Cash that needs to be subtracted from the ladders

    // Iterate through each user's ladder to update the extra cash
    for (const ele of allUserLadder) {
      const ladderExtraCash = convertToCurrency(ele.lad_extra_cash_left); // Convert the ladder's extra cash to the correct format

      // If no remaining cash needs to be subtracted, exit the loop
      if (remainingCash <= 0) {
        break;
      }

      // If remaining cash is greater than or equal to the ladder's extra cash
      if (remainingCash >= ladderExtraCash) {
        totalLadderExtraCashLeft += ladderExtraCash; // Add the ladder's extra cash to the total
        laddersToUpdate.push({ lad_id: ele.lad_id, newExtraCash: 0 }); // Set the ladder's extra cash to 0 and store the update
        remainingCash -= ladderExtraCash; // Subtract the ladder's extra cash from the remaining cash
      } else {
        // If remaining cash is less than the ladder's extra cash
        totalLadderExtraCashLeft += remainingCash; // Add the remaining cash to the total
        laddersToUpdate.push({
          lad_id: ele.lad_id,
          newExtraCash: ladderExtraCash - remainingCash,
        }); // Update the ladder's extra cash by subtracting the remaining cash
        remainingCash = 0; // Set remaining cash to 0 since it's fully utilized
      }
    }

    // Update each ladder's extra cash in the database
    for (const ladder of laddersToUpdate) {
      await dd_ladders_implementation.update(
        { lad_extra_cash_left: ladder.newExtraCash }, // Update with the new extra cash value
        { where: { lad_id: ladder.lad_id } } // Specify the ladder ID to update
      );
    }
  } catch (error) {
    console.log(error);
    return { status: false, error: error };
  }
};

const modifyLadder = async (ladderId, ladderUserId, ladderObject, res) => {
  //   const t = await Sequelize.transaction({
  //     isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED
  //  });
  try {
    if (ladderId) {
      if (!ladderUserId) {
        throw new Error("lad_user_id is required.");
      }
    } else {
      throw new Error("lad_id is required.");
    }

    // check whether the ladder is exist or not
    const ladder = await dd_ladders_implementation.findOne({
      where: { lad_id: ladderId, lad_user_id: ladderUserId },
      // transaction: t,
    });

    // if ladder does not exist throw message : ladder not found or something else...
    if (!ladder) {
      throw new Error("Ladder not found or not modified successfully");
    }

    const ladderUpdateObject = {};
    Object.keys(ladderObject).map((key) => {
      if (ladderObject[key]) {
        ladderUpdateObject[key] = ladderObject[key];
      }
    });

    if (
      ladderUpdateObject?.lad_status &&
      ladderUpdateObject?.lad_status == "ACTIVE"
    ) {
      const time_stamp = new Date();
      ladderUpdateObject.lad_activate_time = time_stamp;
    } else if (
      ladderUpdateObject?.lad_status &&
      ladderUpdateObject?.lad_status == "INACTIVE"
    ) {
      const time_stamp = new Date();
      ladderUpdateObject.lad_inactivate_time = time_stamp;
    }

    // update the ladder data that you want to update
    const ladderUpdate = await dd_ladders_implementation.update(
      ladderUpdateObject,
      { where: { lad_id: ladderId, lad_user_id: ladderUserId } }
    );

    // await t.commit();

    // after successfull updation of ladder return from the function
    if (ladderUpdate) {
      let type = `Ladder Update`;
      let jsonData = {};
      // jsonData.buy_entry = convertToCurrency(ladder.order_open_price);
      // jsonData.buyQuantity = convertToUnits(ladder.order_units);
      await create_user_activity(
        `${ladder.lad_ticker} (${ladder.lad_exchange}) ${ladder.lad_name} Updated`,
        ladderUserId,
        ladderId,
        jsonData,
        type,
        5,
        null,
        res
      );
      return true;
      // return res.status(200).json({ message: "Ladder modified successfully" });
    }
  } catch (error) {
    // await t.rollback();
    console.error("Error modifying ladder", error);
    throw error;
  }
};

const checkAndStoreLadderTicker = async (tickerId, tickerName, price) => {
  try {
    // Parallel queries to gather required data

    // Prepare values to update
    // const isInWatchlist = !!(isSelectedInStocks || isSelectedInWatchlist);

    // Check if the ladder ticker exists
    const [tickerRecord, created] = await dd_ticker_with_ladder.findOrCreate({
      where: { ladder_ticker_id: tickerId },
      defaults: {
        ladder_ticker_name: tickerName,
        price,
        ladder_count: 1,
        watchlist_count: 0, // Initially set to 1
        selected_ticker_count: 0, // Default ladder count // Initially set to 1
        // is_ticker_in_watchlist: isInWatchlist,
        ladder_ticker_id: tickerId,
      },
    });

    console.log("create", created);
    if (!created) {
      // Increment the ladder_count dynamically
      tickerRecord.ladder_count += 1; // Update to 2
      await tickerRecord.save(); // Save the updated record
    }
    console.log(`Ticker ${tickerName} processed successfully!`);
  } catch (error) {
    console.error("Error in checkAndStoreLadderTicker:", error);
    throw error;
  }
};

const decrementLadderCount = async (tickerId) => {
  try {
    // Find the ticker record in dd_ticker_with_ladder
    const tickerRecord = await dd_user_stock.findOne({
      where: { us_ticker_id: tickerId, isDeleteUserStock: false },
    });

    if (tickerRecord) {
      // Decrement the ladder count
      tickerRecord.us_number_of_ladder -= 1;

      // Check if ladder_count, selected_ticker_count, and watchlist_count are all zero
      if (
        tickerRecord.us_number_of_ladder <= 0 &&
        tickerRecord.us_number_of_watchlist <= 0
      ) {
        // Delete the ticker record
        await tickerRecord.destroy();
        console.log(
          `Ticker ${tickerRecord.us_ticker} removed as all counts reached zero.`
        );
      } else {
        // Ensure ladder_count does not go below zero
        if (tickerRecord.us_number_of_ladder < 0) {
          tickerRecord.us_number_of_ladder = 0;
        }
        // Save the updated record
        await tickerRecord.save();
        console.log(
          `Ticker ${tickerRecord.us_ticker} updated: ladder_count = ${tickerRecord.us_number_of_ladder},  watchlist_count = ${tickerRecord.us_number_of_watchlist}.`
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

const isBrokerHasEnoughCashProvideToUser = async (req, res, next) => {
  try {
    if (req.current_trading_mode == "REAL") {
      // const userId = convertToUnits(req.params.id);
      // const brokerDetails = await dd_broker.findOne({ where: { reg_id: userId }, raw: true });
      // if (brokerDetails) {
      //   const { lad_cash_allocated } = req.body;
      //   const { broker_name, broker_api_credentials, broker_other_details } = brokerDetails;
      //   if (broker_name == "AngelOne") {
      //     await angelOneFundsAndMarginsMethod(req, next, broker_other_details, broker_api_credentials, lad_cash_allocated);
      //   }
      // } else {
      //   throw new NotFoundError(`Broker not found. Please log in with your broker.`);
      // }      
    } else {
      next();
    }
  } catch (error) {
    return errorResponse(
      res,
      error,
      req.url
    );
  }
}
const isUserBrokerAccountLogin = async (req, res, next) => {
  try {
    if (req.current_trading_mode == "REAL") {
      console.log("AngelOne__");
      
      const userId = convertToUnits(req.params.id);
      const user = { broker: "AngelOne", userId: userId }
      const traTradingService = await TradingService.create(user);
      const brokerAccountFundsDetails = await traTradingService.getFundsAndMargin();
      // console.log("brokerAccountFundsDetails",brokerAccountFundsDetails);
      next();
    } else {
      next();
    }
  } catch (error) {
    return errorResponse(
      res,
      error,
      req.url
    );
  }
}


const ordergenerator = async (lad_id, tradingMode) => {
  try {
    const ladderDetails = await dd_ladders_implementation.findOne({ where: { lad_id: lad_id, lad_trading_mode: tradingMode }, raw: true });
    const currentPrice = await findCurrentPrice(ladderDetails.lad_ticker_id, ladderDetails.lad_user_id, ladderDetails.lad_trading_mode);
    let orderObject = {
      order_type: "BUY",
      order_status: "OPEN",
      order_ladder_name: ladderDetails.lad_name,
      order_user_id: ladderDetails.lad_user_id,
      order_position_id: null,
      order_ladder_id: ladderDetails.lad_id,
      order_automated: 1,
      order_open_price: currentPrice,
      order_trading_mode: tradingMode,
      order_units: ladderDetails.lad_initial_buy_quantity,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: ladderDetails.lad_ticker,
      isDeletedOrders: false,
    };
    if (tradingMode == "REAL") {
      // Crate order function
      const options = { orderType: "MARKET" }
      await createRealTradingOrder(orderObject, options);
    } else {
      // simultion/ Real-time paper
      let openOrderList = createOrder(orderObject, tradingMode);
      const initialBuy = false;
      await executeOrderForSimulation(
        openOrderList,
        initialBuy,
        res,
        ladderDetails.lad_user_id,
        ladderDetails.lad_trading_mode
      );
    }
  } catch (error) {
    throw error;
  }
}

const checkIsBrokerHasEnoughCash = async (new_cash_added, userId) => {
  try {
    const user = { broker: "AngelOne", userId: userId };
    const traTradingService = await TradingService.create(user);
    const fundsAndMarginData = await traTradingService.getFundsAndMargin();

    console.log("fundsAndMarginData", fundsAndMarginData);

    let availableCashInBrokerAccount = convertToCurrency(fundsAndMarginData.availablecash);

    const ladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_deleted: { [Op.eq]: 0 },
        lad_trading_mode: "REAL",
        isDeleteLadImp: false
      },
      raw: true
    });

    if (ladderList.length > 0) {
      for (const ladderDetails of ladderList) {
        ladderDetails.lad_initial_buy_executed // false mean initial buy not executed
        if (ladderDetails.lad_initial_buy_executed == true) {
          const holdingOrder = await dd_orders.findOne({
            attributes: ["order_id", "order_open_price", "order_units"],
            where: {
              order_type: "BUY",
              order_status: "OPEN",
              order_trading_mode: "REAL",
              isDeletedOrders: false,
              order_follow_up: "Cash_holding_order",
              order_ladder_id: ladderDetails.lad_id
            },
            raw: true
          });

          console.log("__holdingOrder", holdingOrder);

          if (holdingOrder) {
            const holdingOrderValue = convertToCurrency(holdingOrder.order_open_price) * convertToUnits(holdingOrder.order_units);
            availableCashInBrokerAccount = availableCashInBrokerAccount - holdingOrderValue;
          }

          const replicateOrderList = await dd_orders.findAll({
            attributes: ["order_id", "order_open_price", "order_units"],
            where: {
              order_type: "BUY",
              order_status: "OPEN",
              order_trading_mode: "REAL",
              isDeletedOrders: false,
              order_follow_up: "replicate_trade_no_follow_up"
            },
            raw: true
          });

          if (replicateOrderList.length > 0) {
            for (const replicateOrder of replicateOrderList) {
              const replicateOrderValue = convertToCurrency(replicateOrder.order_open_price) * convertToUnits(replicateOrder.order_units);
              availableCashInBrokerAccount = availableCashInBrokerAccount - replicateOrderValue;
            }
          }
        }
        else {
          if (holdingOrder) {
            availableCashInBrokerAccount = availableCashInBrokerAccount - convertToCurrency(ladderDetails.lad_cash_allocated);
          }
        }
      }
    }

    console.log("availableCashInBrokerAccount", availableCashInBrokerAccount);

    const availableCash = availableCashInBrokerAccount;
    if (convertToCurrency(availableCash) < convertToCurrency(new_cash_added)) {
      throw new BadRequestError(`Cash must be less than or equal to the ${availableCash}.`);
    }
  } catch (error) {
    throw error;
  }
}


const checkLadderLimitForUser = async (tradingMode, userId) => {
  try {

     const checkSubscribePlan = await razorpayTransaction.findOne({
      where: { reg_id: userId, status: "paid" },
      order: [['createdAt', 'DESC']],
      raw: true,
    });

    console.log("checkSubscribePlan", checkSubscribePlan);

    if (!checkSubscribePlan) {
      throw new Error("No active subscription found for this user.");
    }

    const subscriptionDate = moment(checkSubscribePlan.created_at);
    const today = moment();
         console.log("checkSubscribePlan", today.diff(subscriptionDate, 'days'), checkSubscribePlan.created_at);
      if (today.diff(subscriptionDate, 'days') > 30) {
      throw new Error("Subscription has expired. Please renew to activate ladders.");
    }


    if (checkSubscribePlan?.status == "paid") {
      const activeLadderCount = await dd_ladders_implementation.count({
        where: {
          lad_user_id: userId,
          lad_status: 'ACTIVE',
          lad_trading_mode: tradingMode,
          isDeleteLadImp: false,
          lad_deleted: false,
        },
      });

      console.log("activeLadderCount", activeLadderCount);
          
     const amount = Number(checkSubscribePlan?.amount); 

      let allowedLimit;
        if (amount === 30000) {
        allowedLimit = 2;
      } else if (amount === 100000) {
        allowedLimit = 10;
      } else if (amount === 300000) {
        allowedLimit = 15;
      } else if (amount === 500000) {
        allowedLimit = Infinity; // No limit
      } else {
        allowedLimit = 0; // Unknown/unsupported plan
      }
 
       console.log("activeLadderCount", activeLadderCount,amount);

       if (allowedLimit !== Infinity && activeLadderCount >= allowedLimit) {
        throw new Error(`You can create a maximum of ${allowedLimit} active ladders for this subscription plan`);
      }

      return true;
  }   else {
      throw new Error("No active subscription found for this user.");
    }
  } catch (error) {
    throw error;
  }
}

const handleCancelOrderWhenActivateLadder = async (ladderDetails, ladderStatus) => {
  try {
    const tradingMode = ladderDetails.lad_trading_mode;
    const ladderId = ladderDetails.lad_id;
    if (ladderStatus == "ACTIVE") {
      const orderList = await dd_orders.findAll({
        where: {
          order_ladder_id: ladderId,
          isDeletedOrders: false,
          order_status: "CANCELLED_BY_LADDER",
        },
        raw: true
      });

      console.log('ladderDetails, ladderStatus', ladderDetails, ladderStatus);

      for (const order of orderList) {
        if (tradingMode == "SIMULATION-PAPER") {
          await dd_orders.update(
            { order_status: "OPEN" },
            { where: { order_id: order.order_id } }
          )
        }
        else if (tradingMode == "REALTIME-PAPER") {
          // if REAL-TIME 
          await dd_orders.update(
            { order_status: "OPEN" },
            { where: { order_id: order.order_id } }
          )

          await addOrderInRedisOrderBook(
            order.order_stock_name,
            order.order_exchange,
            order.order_open_price,
            order.order_id,
            order.order_type,
            order.order_user_id
          );
        }
        else if (tradingMode == "REAL") {
          const user = { broker: "AngelOne", userId: order.order_user_id };
          const traTradingService = await TradingService.create(user);
          if (order.broker_gtt_id || order.order_follow_up == "Cash_holding_order") {
            try {
              await traTradingService.placeGttOrder(order);
            } catch (error) {
              await create_user_activity(
                `Error occurred for user in angelOneWebsocketOrderStatus: ${order.order_user_id}`,
                order.order_user_id,
                null,
                { error: error.message },
                "Logging Bugs",
                4,
                null
              );
            }
          } else {
            try {
              await createRealTradingOrder(order);
            } catch (error) {
              await create_user_activity(
                `Error occurred for user in creating order: ${order.order_user_id}`,
                order.order_user_id,
                order.order_ladder_id,
                { error: error.message },
                "Logging Bugs",
                4,
                null
              );
            }
          }
        }
      }

    }
    else {
      const orderList = await dd_orders.findAll({
        where: {
          order_ladder_id: ladderId,
          isDeletedOrders: false,
          [Op.or]: [
            { order_status: "OPEN" },
            {
              [Op.and]: [
                { order_status: "CANCELED" },
                { order_cancelled_by_broker: "YES" }
              ]
            }
          ]
        },
        raw: true
      });

      for (const order of orderList) {
        if (tradingMode == "REAL") {
          const user = { broker: "AngelOne", userId: order.order_user_id };
          const traTradingService = await TradingService.create(user);
          try {
            if (order.order_status == "OPEN") {
              if (order.broker_gtt_id) {
                await traTradingService.cancelGttOrder(order);
              } else {
                await traTradingService.cancelOrder(order);
              }
            }
          } catch (error) {
            await create_user_activity(
              `Error in cancelling order: ${order.order_id}, ${error.message}.`,
              order.order_user_id,
              order.order_ladder_id,
              {},
              "Error",
              4,
              null,
            );
          }
          await dd_orders.update(
            { order_status: "CANCELLED_BY_LADDER" },
            { where: { order_id: order.order_id } }
          )
        }
        else if (tradingMode == "REALTIME-PAPER") {
          await removeOrderFromRedisOrderBook(order.order_id);
          await dd_orders.update(
            { order_status: "CANCELLED_BY_LADDER" },
            { where: { order_id: order.order_id } }
          )
        }
        else if (tradingMode == "SIMULATION-PAPER") {
          await dd_orders.update(
            { order_status: "CANCELLED_BY_LADDER" },
            { where: { order_id: order.order_id } }
          )
        }
      }
    }
  } catch (error) {
    throw error;
  }
}

const recreateLadder = async (userId, tradingMode) => {
  try {
    console.log("userId, tradingMode",userId, tradingMode);
    
    if (!userId || !tradingMode) {
      throw new BadRequestError("userId or tradingMode is missing.");
    }

    const ladderList = await dd_ladders_implementation.findAll(
      {
        where: {
          lad_status: "ACTIVE",
          lad_user_id: userId,
          isDeleteLadImp: false,
          lad_current_status: "CURRENT",
          lad_trading_mode: tradingMode
        },
        raw: true
      },
    );

    for (const ladderDetails of ladderList) {
      await cancelAllTheOrder(ladderDetails);
      await deleteDeactivateAndChangeStatusOfLadderToModified(ladderDetails);
      const newLadder = await createNewLadderForRecreateLadder(ladderDetails);
      const { newTrades, recentTradeId } = await createNewTrades(ladderDetails, newLadder, 1);
      await dd_trades.update({ isDeleteTrade: true }, { where: { trade_ladder_id: ladderDetails.lad_id } });
      await updateRecentTradeIdInLadder(recentTradeId, newLadder);
      await dd_orders.update({ order_ladder_id: newLadder.lad_id }, { where: { order_ladder_id: ladderDetails.lad_id } });
      if (ladderDetails.lad_current_quantity == 0 && ladderDetails.lad_initial_buy_executed == false) {
        let orderDetails = [];
        const orderObject = createNewInitialOrderObject(newLadder);
        orderDetails = await createOrder(orderObject, tradingMode, true);
        const orderTradeObject = createOrderTradeObjectForInitialBuyOrder(newLadder);
        if (orderDetails.createOrderList.length > 0) {
          orderTradeObject.ot_order_id = orderDetails.createOrderList[0].order_id;
          await createOrderTrades(orderTradeObject, tradingMode, "");
        }
      } else {
        const lastExecutedOrder = await findLastExecutedOrderOfLadder(newLadder);
        console.log("lastExecutedOrder", lastExecutedOrder);
        if (!lastExecutedOrder) {
          console.log("ladderDetails.lad_current_quantity",ladderDetails.lad_current_quantity);
          console.log("ladderDetails.lad_initial_buy_executed",ladderDetails.lad_initial_buy_executed);
        }
        // console.log("lastExecutedOrderUsingOlfLadder",lastExecutedOrderUsingOlfLadder);
        await createBuySellOrderForLadder(newLadder, lastExecutedOrder)
      }
    }
    console.log("Ladder successfully recreated for user:", userId);
  } catch (err) {
    console.log(err);
    // throw err;
  }
};

const cancelAllTheOrder = async (ladderDetails) => {
  try {
    const openOrderList = await dd_orders.findAll({ where: { order_status: "OPEN", order_ladder_id: ladderDetails.lad_id, isDeletedOrders: false }, raw: true });
    for (const openOrder of openOrderList) {
      try {
        if (openOrder.order_trading_mode == "REAL") {
          if (openOrder.broker_gtt_id) {
            await cancelGTTRealOrder(openOrder);
          } else {
            await cancelRealOrder(openOrder);
          }
        } else {
          await cancelSimulatedOrder(
            openOrder.order_id,
            "res",
            openOrder.order_id
          );
        }
      } catch (error) {
        console.log("error in cancelling order");
        await create_user_activity(
          "Error from cancelAllTheOrder function",
          openOrder.order_user_id,
          null,
          { error: error.message },
          "Logging Bugs",
          4,
          null,
          ""
        );
      }
    }
  } catch (error) {
    throw error;
  }
}

const createNewLadderForRecreateLadder = async (ladderDetails) => {
  try {
    const ladderObj = {
      lad_user_id: ladderDetails.lad_user_id,
      lad_definition_id: ladderDetails.lad_definition_id,
      lad_position_id: ladderDetails.lad_position_id,
      lad_ticker: ladderDetails.lad_ticker,
      lad_name: ladderDetails.lad_name,
      lad_status: ladderDetails.lad_status,
      lad_ticker_id: ladderDetails.lad_ticker_id,
      lad_exchange: ladderDetails.lad_exchange,
      lad_trading_mode: ladderDetails.lad_trading_mode,
      lad_cash_allocated: ladderDetails.lad_cash_allocated,
      lad_step_size: ladderDetails.lad_step_size,
      lad_cash_gain: ladderDetails.lad_cash_gain,
      lad_cash_assigned: ladderDetails.lad_cash_assigned,
      lad_cash_left: ladderDetails.lad_cash_left,
      lad_last_trade_price: convertToCurrency(ladderDetails.lad_last_trade_price),
      lad_last_trade_order_price: convertToCurrency(ladderDetails.lad_last_trade_order_price),
      lad_minimum_price: ladderDetails.lad_minimum_price,
      lad_extra_cash_generated: ladderDetails.lad_extra_cash_generated,
      lad_realized_profit: ladderDetails.lad_realized_profit,
      lad_initial_buy_quantity: ladderDetails.lad_initial_buy_quantity,
      lad_default_buy_sell_quantity: ladderDetails.lad_default_buy_sell_quantity,
      lad_target_price: ladderDetails.lad_target_price,
      lad_num_of_steps_above: ladderDetails.lad_num_of_steps_above,
      lad_num_of_steps_below: ladderDetails.lad_num_of_steps_below,
      lad_cash_needed: ladderDetails.lad_cash_needed,
      lad_initial_buy_price: ladderDetails.lad_initial_buy_price,
      target_price_multiplier: ladderDetails.target_price_multiplier,
      lad_current_quantity: ladderDetails.lad_current_quantity,
      lad_initial_buy_executed: ladderDetails.lad_initial_buy_executed,
      lad_unsold_stock_cash_gain: ladderDetails.lad_unsold_stock_cash_gain,
      lad_recent_trade_id: ladderDetails.lad_recent_trade_id,
      lad_reinvest_extra_cash: ladderDetails.lad_reinvest_extra_cash,
      lad_deleted: ladderDetails.lad_deleted,
      time_to_recover_investment_in_years: ladderDetails.time_to_recover_investment_in_years,
      time_to_recover_losses_in_days: ladderDetails.time_to_recover_losses_in_days,
      no_of_trades_per_month: ladderDetails.no_of_trades_per_month,
      amount_already_recovered: ladderDetails.amount_already_recovered,
      lad_executed_orders: ladderDetails.lad_executed_orders,
      lad_open_orders: ladderDetails.lad_open_orders,
      continue_trading_after_hitting_target_price: ladderDetails.continue_trading_after_hitting_target_price,
      lad_recent_order_id: ladderDetails.lad_recent_order_id,
      merged_with_lad_ids: ladderDetails.merged_with_lad_ids,
      no_of_orders: ladderDetails.no_of_orders,
      recent_run: ladderDetails.recent_run,
      lad_initial_order_executed_time: ladderDetails.lad_initial_order_executed_time,
      total_tax_cost: ladderDetails.total_tax_cost,
      actual_brokerage_cost: ladderDetails.actual_brokerage_cost,
      future_stock_to_buy: ladderDetails.future_stock_to_buy,
      lad_current_status: "CURRENT",
    }
    const newLadder = await dd_ladders_implementation.create(ladderObj);
    return newLadder;
  } catch (error) {
    throw error;
  }
}

const createNewLadderForResetLadder = async (ladderDetails, ladderParameters, ladderName) => {
  try {
    console.log(ladderParameters.lad_initial_buy_price);
    console.log("ladderParameters",ladderParameters);
    
    const ladderObj = {
      lad_user_id: ladderDetails.lad_user_id,
      lad_position_id: ladderDetails.lad_position_id,
      lad_definition_id: ladderDetails.lad_definition_id,
      lad_ticker: ladderDetails.lad_ticker,
      lad_cash_allocated: ladderParameters.actualCashAllocated,
      lad_name: ladderName,
      lad_status: "ACTIVE",
      lad_ticker_id: ladderDetails.lad_ticker_id,
      lad_exchange: ladderDetails.lad_exchange,
      lad_trading_mode: ladderDetails.lad_trading_mode,
      lad_step_size: ladderParameters.stepSize,
      lad_cash_gain: 0,
      lad_cash_assigned: ladderParameters.cashAssigned,
      lad_cash_left: 0,
      lad_minimum_price: ladderDetails.lad_minimum_price,
      lad_extra_cash_generated: 0,
      lad_initial_buy_quantity: ladderParameters.initialBuyQuantity,
      lad_default_buy_sell_quantity: ladderParameters.orderSize,
      lad_target_price: ladderParameters.targetPrice,
      lad_num_of_steps_above: ladderParameters.calculatedStepsAbove,
      lad_num_of_steps_below: ladderParameters.numberOfStepsBelow,
      lad_cash_needed: ladderParameters.cashNeeded,
      lad_initial_buy_price: ladderParameters.initialBuyPrice,
      target_price_multiplier: ladderParameters.targetPriceMultiplier,
      lad_current_quantity: 0,
      lad_initial_buy_executed: false,
      lad_reinvest_extra_cash: ladderDetails.lad_reinvest_extra_cash,
      lad_deleted: false,
      continue_trading_after_hitting_target_price: ladderDetails.continue_trading_after_hitting_target_price,
      recent_run: ladderDetails.recent_run,
      lad_initial_order_executed_time: ladderDetails.lad_initial_order_executed_time,
      total_tax_cost: ladderDetails.total_tax_cost,
      actual_brokerage_cost: ladderDetails.actual_brokerage_cost,
      lad_current_status: "CURRENT",
    }
    const newLadder = await dd_ladders_implementation.create(ladderObj);
    return newLadder;
  } catch (error) {
    throw error;
  }
}

const createNewInitialOrderObject = (ladder) => {
  let orderObject = {
    order_type: "BUY",
    order_status: "OPEN",
    order_ladder_name: ladder.lad_name,
    order_user_id: ladder.lad_user_id,
    order_position_id: null,
    order_ladder_id: ladder.lad_id,
    order_automated: 1,
    order_open_price: ladder.lad_initial_buy_price,
    order_trading_mode: ladder.lad_trading_mode,
    order_units: ladder.lad_initial_buy_quantity,
    order_closed_units: 0,
    order_cash_gain: 0,
    order_realized_profit: 0,
    order_exchange: ladder.lad_exchange,
    order_ticker_id: ladder.lad_ticker_id,
    order_stock_name: ladder.lad_ticker,
    isDeletedOrders: false,
    cumulative_executed_orders: 0,
    order_settled_trade_units: 0,
    order_unsettled_trade_units: 0,
    order_lad_unsold_stocks_cash_gain: 0.0,
  };
  return orderObject
}
const createOrderTradeObjectForInitialBuyOrder = (ladder) => {
  let orderTradeObject = {
    ot_order_type: "BUY",
    ot_order_status: "OPEN",
    ot_user_id: ladder.lad_user_id,
    ot_position_id: null,
    ot_ladder_id: ladder.lad_id,
    ot_automated: 1,
    ot_trade_execution_price: null,
    ot_trading_mode: ladder.lad_trading_mode,
    ot_trade_units: 0,
    ot_order_units: ladder.lad_initial_buy_quantity,
    ot_trade_order_units: ladder.lad_initial_buy_quantity,
    ot_trade_buy_price: ladder.lad_initial_buy_price,
    ot_order_closed_units: 0,
    ot_cash_gain: 0,
    ot_realized_profit: 0,
    ot_exchange: ladder.lad_exchange,
  };
  return orderTradeObject
}

const findLastExecutedOrderOfLadder = async (ladderDetails) => {
  const lastExecutedOrder = await dd_orders.findOne({
    where: {
      order_ladder_id: ladderDetails.lad_id,
      order_status: "CLOSED",
      isDeletedOrders: false,
    },
    raw: true,
    order: [["createdAt", "DESC"]],
  });
  return lastExecutedOrder;
}

const createBuySellOrderForLadder = async (ladder, executedOrder) => {
  const previousTrade = await dd_trades.findOne({
    where: {
      trade_user_id: ladder.lad_user_id,
      trade_ladder_id: ladder.lad_id,
      trade_status: "UNSETTLED",
      trade_type: "BUY",
    },
    raw: true,
    order: [["trade_id", "DESC"]], // Order by trade_id in descending order to get the latest one
  });

  const corresPondingOrder = await dd_orders.findOne({
    where: {
      order_ladder_id: executedOrder.order_ladder_id,
      previous_ladder_order_id: executedOrder.previous_ladder_order_id,
      order_id: { [Op.ne]: executedOrder.order_id },
      isDeletedOrders: false
    },
    raw: true,
  });
  let buyPrice = null;
  let sellPrice = null;
  let buyQty = null;
  let sellQty = null;
  if (executedOrder.order_type == "BUY") {
    buyPrice = convertToCurrency(executedOrder.order_open_price);
    buyQty = convertToUnits(executedOrder.order_units);
    sellPrice = corresPondingOrder ? convertToCurrency(corresPondingOrder.order_open_price) : null;
    sellQty = corresPondingOrder ? convertToUnits(corresPondingOrder.order_units) : null;
  } else {
    sellPrice = convertToCurrency(executedOrder.order_open_price);
    sellQty = convertToUnits(executedOrder.order_units);
    buyPrice = corresPondingOrder ? convertToCurrency(corresPondingOrder.order_open_price) : null;
    buyQty = corresPondingOrder ? convertToUnits(corresPondingOrder.order_units) : null;
  }

  const price = convertToCurrency(executedOrder.order_execution_price);

  const tradeId = previousTrade?.trade_id || null;
  const result = await checkWithPrice(
    price,
    convertToUnits(ladder.lad_current_quantity),
    sellPrice,
    buyPrice,
    Math.abs(sellQty),
    buyQty,
    convertToCurrency(ladder.lad_step_size),
    convertToUnits(ladder.lad_default_buy_sell_quantity)
  );
  console.log("Price check result:", result);
  await create_user_activity(
    `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
    ladder.lad_user_id,
    ladder.lad_id,
    {},
    "Calculate Details",
    2,
    null,
    "res"
  );
  if (result[4] == true) {
    const limitOrderBuyPrice = result[2];
    const limitOrderBuyQty = result[3];
    const limitOrderSellPrice = result[0];
    const limitOrderSellQty = result[1];

    const orderValidationDetails = await handleLimitOrdersValidations(
      executedOrder.order_id,
      executedOrder.order_user_id,
      limitOrderBuyPrice,
      limitOrderBuyQty,
      limitOrderSellPrice,
      limitOrderSellQty,
      "res"
    );
    console.log("Order Validation Details:", orderValidationDetails);

    const orderListCreated = await handleLimitOrders(
      executedOrder.order_id,
      executedOrder.order_user_id,
      tradeId,
      limitOrderBuyPrice,
      limitOrderBuyQty,
      limitOrderSellPrice,
      limitOrderSellQty,
      orderValidationDetails.tradesToSettle,
      ""
    );
    console.log("Order List Created:", orderListCreated);
  }

}


module.exports = {
  findNameAndExchange,
  updateLadderParameters,
  createLadderName,
  fetchLadderDetailsByLadderId,
  transformedLadderData,
  handleStopTradingMode,
  handleStartTradingMode,
  fetchAllActiveLaddersWhoseInitialBuyisExecyted,
  fetchOnlyAllActiveLadder,
  checkLadderLimitForUser,
  modifyLadder,
  checkAndStoreLadderTicker,
  decrementLadderCount,
  isBrokerHasEnoughCashProvideToUser,
  ordergenerator,
  checkIsBrokerHasEnoughCash,
  isUserBrokerAccountLogin,
  handleCancelOrderWhenActivateLadder,
  cancelAllTheOrder,
  createNewLadderForRecreateLadder,
  createNewInitialOrderObject,
  createOrderTradeObjectForInitialBuyOrder,
  findLastExecutedOrderOfLadder,
  createBuySellOrderForLadder,
  recreateLadder,
  createNewLadderForResetLadder
};                                                                                                                                                                                                         
