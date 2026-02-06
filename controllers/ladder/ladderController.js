const {
  dd_ladders_implementation
} = require("../../models/ladder/ladderModels");
const moment = require("moment");
const {
  createLadderName,
  transformedLadderData,
  updateLadderParameters,
  handleStartTradingMode,
  handleStopTradingMode,
  findNameAndExchange,
  modifyLadder,
  checkAndStoreLadderTicker,
  decrementLadderCount,
  ordergenerator,
  checkLadderLimitForUser,
  handleCancelOrderWhenActivateLadder,
  recreateLadder,
  createNewLadderForResetLadder,
  createOrderTradeObjectForInitialBuyOrder,
  createNewInitialOrderObject
} = require("./ladderMethods");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const {
  dd_registrations,
  dd_user_configurations
} = require("../../util/associations");
const {
  dd_selected_stocks
} = require("../../models/stock/selectedStocksModel");
const {
  getLadderCreationTickers
} = require("../selectedStocks/selectedStockMethods");
const {
  dd_user_account_details
} = require("../../models/userAcount/userAccountModel");
const {
  dd_ladders_definition
} = require("../../models/ladder/ladderDefinitationModel");
const { sequelizeInstance } = require("../../util/database");
const { updateCountFieldsInAccountTbl } = require("../account/accountMethods");
const { create_user_activity } = require("../activity/activityMethods");
const { Sequelize } = require("sequelize");
const {
  cancelSimulatedOrderOfLadder,
  createOrder,
  updateOrderStatusParameters,
  updateOrderPerformanceParameters,
  updateLadderRecentOrderAndPrevNextParameters,
  fetchAllOpenOrderOfByLadId,
  handleLimitOrders,
  cancelSimulatedOrder,
  updateNumberOfTradesCountOfLadder,
  cancelRealOrder,
  cancelGTTRealOrder,
  createSellOrderTradeRelation,
  createBuyOrderTradeRelation,
  modifyRealCashHoldingOrder,
  createRealCashHoldingOrder,
  checkSellOrderForLadder,
  handleExecutionOfModifyTargetOrder
} = require("../order/orderMethods");
const {
  addLadderCashNeededInAccountUnallocatedCash,
  updateAccountPerformanceParameters,
  updateAccountCalculatedValuesParameters
} = require("../account/accountUpdateMethods");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const {
  createOrderTrades,
  updateOrdersTradePerformanceParameters,
  updateOrdersTradeRelationParameters
} = require("../orderTrade/orderTradeMethods");
const {
  calculateCashGain,
  calculateExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateCashNeededForCurrentOrder,
  calculateCashNeededForPreviousOrder,
  calculateNewCashNeededForCurrentOrder,
  calculateFutureStockToBuyAndUpdate,
  calculateModifyTargetLadderValues
} = require("../calculations/calculations");
const { createOrUpdatePosition } = require("../position/positionMethods");
const { dd_trades } = require("../../models/trade/tradeModels");
const { dd_positions } = require("../../models/position/positionModels");
const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
  NotFoundError,
  AuthorizationError
} = require("../errorhandler/responseHandler");
const { dd_orders } = require("../../models/order/orderModel");
const ladder = require("../../validation/ladder");
const nodemailer = require("../nodemailer");
const {
  updateOrdersTradeStatusParameters,
  updateOrderTradesParameters
} = require("../orderTrade/orderUpdateMethods");
const {
  createTrade,
  updateTradeRelationParameters,
  findPreviousTradeId
} = require("../trade/tradeMethods");
const {
  updateLadderStatusParameters,
  updateLadderRelationParameters,
  updateLadderPerformanceParameters,
  updateLadderCalculatedParameters
} = require("./ladderUpdateMethods");

const { fetchLadderQuantity } = require("../reuse/reusableMethods");
const {
  handleLimitOrdersValidations
} = require("../order/orderValidationMethods");
const { Op } = require("sequelize");
const {
  checkBlockEmailListAndSendEmail
} = require("../cronScheduler/cronMethods");
const {
  dd_ticker_with_ladder
} = require("../../models/tickerWithLadder/tickerWithLadderModel");
const {
  fetchDefaultBuySellQtyOfLadder,
  fetchLadderStepSize
} = require("../reuse/reuseable2Methods");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { dd_broker } = require("../../models/broker/brokerModel");
const {
  createRealTradingOrder
} = require("../websocket/angelOneWebSocket/brokerWebSocketService");
const {
  updatePrevClosePriceInDDStockTbl
} = require("../smartAPIs/smartApiFunctions");
const {
  calculateLadderParameters
} = require("../resetAccount/resetAccountMethod");
const { addOrderInRedisOrderBook } = require("../order/orderBookRedis");
const TradingService = require("../../broker/tradingService");
const { cashHoldingOrder } = require("../order/cashNeededholding");
const {
  dd_subscriptions
} = require("../../models/transactions/ddSubscribtionModel");
const {
  dd_subscription_plans
} = require("../../models/subscriptionPlan/ddSubscriptionPlanModels");
const {
  ensureTradingIsEnabled,
  activateLadderInternal
} = require("../../services/oneClickLadderActivate");
const {
  addOrderToGradedLogicQueue
} = require("../gradedLogic/gradedLogicAlgo");
const {
  getLatestStockPrice,
  getUserSimulatedPrice,
  getCurrentPriceBasedOnTradingMode
} = require("../stock/stockMethods");
const {
  realtimeStockQueue,
  setModifyTargetValue
} = require("../../checkQueue");
const {
  razorpayTransaction
} = require("../../models/subscription/razorPayTransaction");
const { Stm } = require("../../util/strategies/Stm");

const implementTheLadder = async (req, res, next) => {
  const transaction = await sequelizeInstance.transaction();
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;
    const isOneClickLadder = req.isOneClickLadder ?? 0;
    const ladderDefinitionId = req.lad_definition_id;

    const {
      lad_ticker_id,
      lad_cash_allocated,
      lad_minimum_price,
      lad_initial_buy_quantity,
      lad_default_buy_sell_quantity,
      lad_target_price,
      lad_num_of_steps_above,
      lad_num_of_steps_below,
      lad_cash_needed,
      lad_initial_buy_price,
      lad_step_size,
      target_price_multiplier,
      continue_trading_after_hitting_target_price,
      lad_cash_assigned,
      estimated_extra_cash_per_month
    } = req.body;

    let stockDetails = {};
    let ticker = null;
    let stockExchange = "";
    if (lad_ticker_id == 2147483647) {
      ticker = "HT";
      stockExchange = "BSE";
      stockDetails = {
        ticker_exchange: "BSE",
        ticker: "HT",
        ticker_security_code: 2147483647,
        ticker_isin_no: "INF200ZKBK20",
        ticker_issuer_name: "Harshal Maheshram LTD."
      };
    } else {
      stockDetails = await findNameAndExchange(lad_ticker_id);
      ticker = stockDetails.ticker;
      stockExchange = stockDetails.ticker_exchange;
    }
    const newLadderName = await createLadderName(userId, lad_ticker_id);

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode },
      transaction
    });

    const lad_inactivate_time = new Date();
    const ladderImplementationDetails = await dd_ladders_implementation.create(
      {
        lad_definition_id: ladderDefinitionId,
        lad_user_id: userId,
        lad_position_id: null,
        lad_ticker: ticker,
        lad_name: newLadderName,
        lad_status: "INACTIVE",
        lad_ticker_id: lad_ticker_id,
        lad_exchange: stockExchange,
        lad_trading_mode: tradingMode,
        lad_cash_allocated: lad_cash_allocated,
        lad_cash_gain: 0.0,
        lad_cash_left: lad_cash_allocated,
        lad_minimum_price: lad_minimum_price,
        lad_initial_buy_quantity: lad_initial_buy_quantity,
        lad_default_buy_sell_quantity: lad_default_buy_sell_quantity,
        lad_target_price: lad_target_price,
        lad_num_of_steps_above: lad_num_of_steps_above,
        lad_num_of_steps_below: lad_num_of_steps_below,
        lad_cash_needed:
          lad_cash_needed + lad_initial_buy_price * lad_initial_buy_quantity,
        lad_initial_buy_price: lad_initial_buy_price,
        lad_current_quantity: 0,
        lad_step_size: lad_step_size,
        target_price_multiplier: target_price_multiplier,
        continue_trading_after_hitting_target_price:
          continue_trading_after_hitting_target_price,
        lad_cash_assigned: lad_cash_assigned,
        recent_run: recentRun?.dataValues?.recent_run_id,
        lad_inactivate_time: lad_inactivate_time,
        is_one_click_ladder: isOneClickLadder,
        estimated_extra_cash_per_month: estimated_extra_cash_per_month
      },
      { transaction }
    );

    let userStock = await dd_user_stock.findOne({
      where: {
        trading_mode: tradingMode,
        us_ticker_id: lad_ticker_id,
        user_id: userId,
        isDeleteUserStock: false
      },
      transaction
    });

    if (!userStock) {
      userStock = await dd_user_stock.create(
        {
          user_id: userId,
          us_number_of_ladder: 0,
          us_ticker: ticker,
          us_ticker_security_code: stockDetails.ticker_security_code,
          us_ticker_isin_no: stockDetails.ticker_isin_no,
          us_ticker_id: lad_ticker_id,
          us_ticker_exchange: stockExchange,
          us_simulated_price: lad_initial_buy_price,
          recent_run: recentRun?.dataValues?.recent_run_id,
          trading_mode: tradingMode
        },
        { transaction }
      );
    }

    if (userStock.us_number_of_ladder == 0) {
      await dd_user_stock.update(
        {
          us_simulated_price: lad_initial_buy_price
        },
        {
          where: {
            user_id: userId,
            us_ticker: ticker
          },
          transaction
        }
      );
    }

    await dd_user_stock.increment("us_number_of_ladder", {
      by: 1,
      where: { us_ticker_id: lad_ticker_id, user_id: userId },
      transaction
    });

    let findDdStock = await dd_stock.findOne({
      where: { ticker_id: lad_ticker_id },
      transaction
    });

    if (!findDdStock) {
      findDdStock = await dd_stock.create(
        {
          ticker_name: ticker,
          ticker_price: lad_initial_buy_price,
          ticker_id: lad_ticker_id,
          ticker_exchange: stockExchange,
          stock_security_code: stockDetails.ticker_security_code,
          stock_isin_no: stockDetails.ticker_isin_no,
          stock_issuer_name: stockDetails.ticker_issuer_name
        },
        { transaction }
      );
    }

    await dd_stock.update(
      {
        ticker_exchange: stockExchange,
        stock_security_code: stockDetails.ticker_security_code,
        stock_isin_no: stockDetails.ticker_isin_no
      },
      {
        where: {
          ticker_id: lad_ticker_id,
          [Op.or]: [
            { ticker_exchange: null },
            { stock_security_code: null },
            { stock_isin_no: null }
          ]
        },
        transaction
      }
    );

    await dd_stock.increment("number_of_ladder", {
      by: 1,
      where: { ticker_id: lad_ticker_id },
      transaction
    });


    await updateCountFieldsInAccountTbl(userId, tradingMode, transaction);

    let type = "Create Ladder";
    let jsonData = {
      target_price: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_target_price
      ),
      initial_purchase_price: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_initial_buy_price
      ),
      minimum_price: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_minimum_price
      ),
      step_size: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_step_size
      ),
      lad_amount: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_cash_left
      )
    };
    await create_user_activity(
      `${ladderImplementationDetails.dataValues.lad_ticker} (${ladderImplementationDetails.dataValues.lad_exchange}) ${ladderImplementationDetails.dataValues.lad_name} Created.`,
      ladderImplementationDetails.dataValues.lad_user_id,
      ladderImplementationDetails.dataValues.lad_id,
      jsonData,
      type,
      1,
      null,
      res,
      transaction
    );

    req.lad_id = ladderImplementationDetails.dataValues.lad_id;

    await transaction.commit();
    if (isOneClickLadder === 1) {
      await ensureTradingIsEnabled(userId);

      if (tradingMode === "REAL") {
        throw new Error("One-click ladder is not allowed in REAL trading mode");
      }

      await activateLadderInternal({
        userId,
        ladderId: ladderImplementationDetails.dataValues.lad_id,
        tradingMode
      });

      return successResponse(res, 201, "Ladder created successfully", {
        lad_id: ladderImplementationDetails.dataValues.lad_id,
        is_one_click: isOneClickLadder
      });
    }
    if (tradingMode == "REALTIME-PAPER" || tradingMode == "REAL") {
      await realtimeStockQueue.add(
        {
          ticker_id: lad_ticker_id,
          ticker_name: ticker,
          ticker_exchange: stockExchange,
          ticker_price: lad_initial_buy_price
        },
        { removeOnComplete: true }
      );
    }

    next();
  } catch (error) {
    console.log("here is the error: ", error);
    await transaction.rollback();
    const userId = convertToUnits(req.params.id);

    await create_user_activity(
      "Error from implementTheLadder function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );

    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while saving Ladder Definition."
      ),
      req.url
    );
  }
};

// Function to implement a new ladder for a user

const saveLadderDefinition = async (req, res, next) => {
  const transaction = await sequelizeInstance.transaction();
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;

    const {
      lad_ticker_id,
      lad_cash_allocated,
      lad_minimum_price,
      lad_initial_buy_quantity,
      lad_default_buy_sell_quantity,
      lad_target_price,
      lad_num_of_steps_above,
      lad_initial_buy_price
    } = req.body;
    console.log("lad_initial_buy_price", lad_initial_buy_price);
    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode },
      transaction
    });

    //create ladder definition
    const createdladderDefinition = await dd_ladders_definition.create(
      {
        lad_definition_user_id: userId,
        lad_definition_ticker_id: lad_ticker_id,
        lad_definition_cash_allocation: lad_cash_allocated,
        lad_definition_minimum_price: lad_minimum_price,
        lad_definition_initial_buy_quantity: lad_initial_buy_quantity,
        lad_definition_default_buy_sell_quantity: lad_default_buy_sell_quantity,
        lad_definition_target_price: lad_target_price,
        lad_definition_num_of_steps_above: lad_num_of_steps_above,
        lad_definition_initial_buy_price: lad_initial_buy_price,
        recent_run: recentRun?.dataValues?.recent_run_id
      },
      { transaction }
    );

    req.lad_definition_id =
      createdladderDefinition.dataValues.lad_definition_id;
    await transaction.commit();
    next();
    // await successResponse(res, 201, "Ladder created successfully")
  } catch (error) {
    await transaction.rollback();
    console.log(error);
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from saveLadderDefinition function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );

    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while saving Ladder Definition."
      ),
      req.url
    );
  }
};
const getImplementedLaddersPostMethod = async (req, res) => {
  try {
    const tickerName = req.body.ticker_name;
    console.log("here is the ticker_name", tickerName);
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;
    let ladderDetails = {};
    if (tickerName == null) {
      ladderDetails = await dd_ladders_implementation.findAll({
        attributes: { exclude: ["lad_deleted", "createdAt", "updatedAt"] },
        where: {
          lad_user_id: userId,
          lad_deleted: 0,
          lad_trading_mode: tradingMode,
          isDeleteLadImp: false
        },
        raw: true
      });
    } else {
      ladderDetails = await dd_ladders_implementation.findAll({
        attributes: { exclude: ["lad_deleted", "createdAt", "updatedAt"] },
        where: {
          lad_user_id: userId,
          lad_deleted: 0,
          lad_trading_mode: tradingMode,
          isDeleteLadImp: false,
          lad_ticker: tickerName
        },
        raw: true
      });
    }

    console.log("ladderDetails", ladderDetails);

    for (let ladder of ladderDetails) {
      ladder.amount_already_recovered = parseFloat(
        ladder.amount_already_recovered
      );
      let orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          order_ladder_id: ladder.lad_id,
          isDeletedOrders: false
        },
        raw: true
      });
      if (orderList.length === 0) {
        orderList = await dd_orders.findAll({
          where: {
            order_user_id: userId,
            order_status: "OPEN",
            order_trading_mode: tradingMode,
            order_position_id: ladder.lad_position_id,
            isDeletedOrders: false
          },
          raw: true
        });
      }
      let isNoFollowUp = true;
      if (orderList.length === 0) {
        isNoFollowUp = false;
      }
      for (let order of orderList) {
        if (order.order_follow_up == "Buy&Sell") {
          isNoFollowUp = false;
        }
      }
      if (isNoFollowUp) {
        ladder.order_follow_up = "NO_FOLLOW_UP";
      } else {
        ladder.order_follow_up = "Buy&Sell";
      }
    }
    const transformedData = await transformedLadderData(ladderDetails);
    const finalData = Object.values(transformedData);
    await successResponse(res, 200, "Ladder fetched successfully", finalData);
  } catch (error) {
    console.log(error);
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from getImplementedLadders function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching Ladders."
      ),
      req.url
    );
  }
};

const getImplementedLadders = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;

    const limit = Math.min(parseInt(req.query.limit) || 10, 10);
    const fetchLimit = limit + 1;
    const cursor = req.query.cursor;

    const whereClause = {
      lad_user_id: userId,
      lad_deleted: 0,
      lad_trading_mode: tradingMode,
      isDeleteLadImp: false
    };

    if (cursor) {
      whereClause.lad_id = { [Op.lt]: cursor };
    }

    let ladderDetails = await dd_ladders_implementation.findAll({
      attributes: { exclude: ["lad_deleted", "updatedAt"] },
      where: whereClause,
      order: [["lad_id", "DESC"]],
      limit: fetchLimit,
      raw: true
    });
    console.log(`ladderDetails has ${ladderDetails.length}`);
    console.log("ladderDetails", ladderDetails);
    let hasMore = false;
    let nextCursor = null;

    if (ladderDetails.length > limit) {
      hasMore = true;
      nextCursor = ladderDetails[limit - 1].lad_id;
      ladderDetails = ladderDetails.slice(0, limit);
    }

    for (let ladder of ladderDetails) {
      const formatted = moment(ladder.createdAt)
        .utc()
        .format("YYYY-MM-DD[T]HH:mm:ss.SSS[Z]");
      ladder.createdAt = formatted;
      console.log("here is the ladder date and the time: ", formatted);
      ladder.amount_already_recovered = parseFloat(
        ladder.amount_already_recovered
      );
      let orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          order_ladder_id: ladder.lad_id,
          isDeletedOrders: false
        },
        raw: true
      });
      if (orderList.length === 0) {
        orderList = await dd_orders.findAll({
          where: {
            order_user_id: userId,
            order_status: "OPEN",
            order_trading_mode: tradingMode,
            order_position_id: ladder.lad_position_id,
            isDeletedOrders: false
          },
          raw: true
        });
      }
      // let isNoFollowUp = true;
      // if (orderList.length === 0) {
      //   isNoFollowUp = false;
      // }
      // for (let order of orderList) {
      //   if (order.order_follow_up == "Buy&Sell") {
      //     isNoFollowUp = false;
      //   }
      // }
      // if (isNoFollowUp) {
      //   ladder.order_follow_up = "NO_FOLLOW_UP";
      // } else {
      //   ladder.order_follow_up = "Buy&Sell";
      // }
    }

    const transformedData = await transformedLadderData(ladderDetails);
    const finalData = Object.values(transformedData);

    console.log("here is the final Data: ", finalData);

    return res.status(200).json({
      status: true,
      message: "Ladder fetched successfully",
      data: finalData,
      pagination: {
        has_more: hasMore,
        next_cursor: nextCursor
      }
    });
  } catch (error) {
    console.log(error);
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from getImplementedLadders function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching Ladders."
      ),
      req.url
    );
  }
};

const getLadderdefinition = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const ladderDefinitionDetails = await dd_ladders_definition.findAll({
      where: { lad_definition_user_id: userId, lad_definition_deleted: 0 },
      raw: true
    });
    await successResponse(
      res,
      200,
      "Ladder definition fetched successfully",
      ladderDefinitionDetails
    );
  } catch (error) {
    console.log(error);
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from getLadderDefinition function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching Ladder Definition."
      ),
      req.url
    );
  }
};

const fetchLadderCreationTickers = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;

    let ladderCreationTickersList = await getLadderCreationTickers(
      userId,
      tradingMode
    );
    const accountCashdetails = await dd_user_account_details.findOne({
      attributes: [
        "account_cash_for_new_ladders",
        "account_unallocated_cash",
        "account_extra_cash_left",
        "account_extra_cash_generated"
      ],
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false
      },
      raw: true
    });

    await Promise.all(
      ladderCreationTickersList.data.ladder_creation_ticker_list.map(
        async (ticker) => {
          let ladderDetails = await dd_ladders_implementation.findAll({
            attributes: [
              "lad_id",
              "lad_user_id",
              "lad_ticker",
              "lad_name",
              "lad_status",
              "lad_ticker_id",
              "lad_exchange",
              "lad_cash_allocated",
              "lad_minimum_price",
              "lad_extra_cash_generated",
              "lad_initial_buy_quantity",
              "lad_default_buy_sell_quantity",
              "lad_target_price",
              "lad_initial_buy_price",
              "lad_definition_id",
              "lad_num_of_steps_above"
            ],
            where: {
              lad_user_id: userId,
              lad_ticker_id: ticker.ss_ticker_id,
              lad_deleted: 0,
              lad_trading_mode: tradingMode,
              isDeleteLadImp: false
            },
            raw: true
          });
          ticker.ladder_details = ladderDetails;
        }
      )
    );
    ladderCreationTickersList.data.account_cash_for_new_ladders =
      accountCashdetails.account_cash_for_new_ladders;
    ladderCreationTickersList.data.account_unallocated_cash =
      accountCashdetails.account_unallocated_cash;
    // ladderCreationTickersList.data.account_extra_cash_left = accountCashdetails.account_extra_cash_left
    ladderCreationTickersList.data.account_extra_cash_generated =
      accountCashdetails.account_extra_cash_generated;
    await successResponse(
      res,
      200,
      "ladder creation tickers fetched successfully",
      ladderCreationTickersList.data
    );
  } catch (error) {
    console.log(error);
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from fetchLadderCreationTickers function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching Ladder Creation Tickers."
      ),
      req.url
    );
  }
};

const updateLadder = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const ladId = convertToUnits(req.body.lad_id);
    const allowedParametersToUpdate = [
      "lad_cash_allocated",
      "lad_minimum_price"
    ];

    let requestedUpdateParameterObject = {};
    allowedParametersToUpdate.forEach((ele) => {
      if (req.body[ele] !== undefined && req.body[ele] !== null) {
        requestedUpdateParameterObject[ele] = req.body[ele];
      }
    });

    if (!requestedUpdateParameterObject.lad_cash_allocated) {
      return errorResponse(
        res,
        new BadRequestError("parameter not allowed to update", 400, ""),
        req.url
      );
    }
    const result = await updateLadderParameters(
      ladId,
      userId,
      requestedUpdateParameterObject
    );

    if (result.status == true) {
      return successResponse(res, 200, "Parameters updated successfully");
    } else {
      return successResponse(res, 200, "Nothing to Update");
    }
  } catch (error) {
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from updateLadder function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred."
      ),
      req.url
    );
  }
};

const updateLadderImplementationStatus = async (req, res) => {
  const t = await sequelizeInstance.transaction({
    isolationLevel: Sequelize.Transaction.ISOLATION_LEVELS.REPEATABLE_READ
  });

  try {
    const userId = convertToUnits(req.userId);
    const ladderId = convertToUnits(req.body.lad_id);
    const ladderStatus = req.body.lad_status;
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: ladderId,
        lad_user_id: userId,
        isDeleteLadImp: false
      },
      transaction: t
    });

    if (ladderDetails) {
      if (ladderDetails.lad_status == "CASH-EMPTY") {
        return res.status(400).json({
          status: false,
          message: "Ladder is cash empty, so it can not be activated"
        });
      }
    }

    const ladderReinvestExtraCash = req.body.lad_reinvest_extra_cash;
    const tradingMode = req.current_trading_mode;
    if (ladderStatus == "ACTIVE" && tradingMode == "REAL") {
      const ladderLimit = await checkLadderLimitForUser(tradingMode, userId);
    }
    const updateObject = {};
    if (ladderStatus !== null && ladderStatus !== undefined) {
      const lad_time = new Date();
      if (ladderStatus == "ACTIVE") {
        updateObject.lad_activate_time = lad_time;
      } else if (ladderStatus == "INACTIVE") {
        updateObject.lad_inactivate_time = lad_time;
      }
      updateObject.lad_status = ladderStatus;
      await handleCancelOrderWhenActivateLadder(ladderDetails, ladderStatus);
    }
    if (
      ladderReinvestExtraCash !== null &&
      ladderReinvestExtraCash !== undefined
    ) {
      updateObject.lad_reinvest_extra_cash = ladderReinvestExtraCash;
    }
    const isLadderImplementationStatusUpdated =
      await dd_ladders_implementation.update(updateObject, {
        where: {
          lad_id: ladderId,
          lad_user_id: userId,
          lad_deleted: 0,
          lad_trading_mode: tradingMode,
          isDeleteLadImp: false
        },
        transaction: t
      });
    const ladderImplementationDetails =
      await dd_ladders_implementation.findByPk(ladderId, {
        raw: true,
        transaction: t
      });

    console.log("ladderImplementationDetails", ladderImplementationDetails);
    const {
      account_cash_needed_for_inactive_ladders,
      account_cash_needed_for_active_ladders
    } = await dd_user_account_details.findOne({
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false
      },
      raw: true,
      transaction: t
    });
    const updateAccountData = {};
    if (ladderStatus === "INACTIVE") {
      updateAccountData.account_cash_needed_for_inactive_ladders =
        convertToCurrency(account_cash_needed_for_inactive_ladders) +
        convertToCurrency(ladderImplementationDetails.lad_cash_needed);
    } else {
      updateAccountData.account_cash_needed_for_inactive_ladders =
        convertToCurrency(account_cash_needed_for_inactive_ladders) -
        convertToCurrency(ladderImplementationDetails.lad_cash_needed);
    }
    await dd_user_account_details.update(updateAccountData, {
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false
      },
      transaction: t
    });
    //create Activity
    let type = "Ladder Update";
    let jsonData = {};
    jsonData.target_price = convertToCurrency(
      ladderImplementationDetails.lad_target_price
    );
    jsonData.minimum_price = convertToCurrency(
      ladderImplementationDetails.lad_minimum_price
    );
    jsonData.step_size = convertToCurrency(
      ladderImplementationDetails.lad_step_size
    );
    await create_user_activity(
      `${ladderImplementationDetails.lad_ticker} (${ladderImplementationDetails.lad_exchange}) ${ladderImplementationDetails.lad_name} Updated`,
      userId,
      ladderId,
      jsonData,
      type,
      1,
      null,
      res
    );

    const laddersDetails = await dd_ladders_implementation.findAll({
      attributes: ["lad_status", "lad_id"],
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_deleted: false,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode
      },
      raw: true,
      transaction: t
    });

    const userDetails = await dd_registrations.findOne({
      attributes: ["reg_trading_status"],
      where: { reg_id: userId },
      raw: true,
      transaction: t
    });
    await t.commit();
    console.log(
      "ladderStatus, laddersDetails, userDetails.reg_trading_status userId",
      ladderStatus,
      laddersDetails,
      userDetails.reg_trading_status,
      userId
    );
    if (
      ladderStatus == "ACTIVE" &&
      laddersDetails.length > 1 &&
      userDetails.reg_trading_status
    ) {
      console.log("IN___trading");
      console.log("tradingMode", tradingMode);
      await handleStartTradingMode(
        true,
        userId,
        tradingMode,
        res,
        req,
        userDetails.reg_trading_status
      );
    } else {
      successResponse(res, 200, "ladder status updated successfully.", []);
    }
  } catch (error) {
    console.log("error", error);
    await t.rollback();
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from updateLadderImplementationStatus function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred Durning Updating Ladder Status."
      ),
      req.url
    );
  }
};

const updateLadderImplementationAllLadderStatus = async (req, res) => {
  const t = await sequelizeInstance.transaction();

  try {
    const userId = convertToUnits(req.userId);
    const ladderStatus = req.body.lad_status; // "ACTIVE" | "INACTIVE"
    const tradingMode = req.current_trading_mode;

    if (!["ACTIVE", "INACTIVE"].includes(ladderStatus)) {
      return errorResponse(
        res,
        new BadRequestError("Invalid ladder status", 400, ""),
        req.url
      );
    }

    // 1️⃣ Fetch all ladders
    const userLadders = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_deleted: false,
        lad_trading_mode: tradingMode
      },
      transaction: t,
      raw: true
    });

    if (!userLadders.length) {
      await t.rollback();
      return errorResponse(
        res,
        new BadRequestError("Ladder Not Found", 400, ""),
        req.url
      );
    }

    // 2️⃣ Subscription validation (REAL mode only)
    let allowedLimit = Infinity;
    let checkSubscribePlan = null;

    if (tradingMode === "REAL") {
      checkSubscribePlan = await razorpayTransaction.findOne({
        where: { reg_id: userId, status: "paid" },
        order: [["created_at", "DESC"]],
        raw: true,
        transaction: t
      });

      if (!checkSubscribePlan) {
        await t.rollback();
        return errorResponse(
          res,
          new BadRequestError(
            "You don't have an active subscription plan.",
            400,
            ""
          ),
          req.url
        );
      }

      const amount = Number(checkSubscribePlan.amount);
      if (amount === 30000) allowedLimit = 2;
      else if (amount === 100000) allowedLimit = 10;
      else if (amount === 300000) allowedLimit = 15;
      else if (amount === 500000) allowedLimit = Infinity;
    }

    // 3️⃣ Validate bulk activation limit
    if (ladderStatus === "ACTIVE" && allowedLimit !== Infinity) {
      const currentActiveCount = await dd_ladders_implementation.count({
        where: {
          lad_user_id: userId,
          lad_status: "ACTIVE",
          lad_trading_mode: tradingMode,
          lad_deleted: false
        },
        transaction: t
      });

      const laddersToActivate = userLadders.filter(
        (l) => l.lad_status !== "ACTIVE"
      ).length;

      if (currentActiveCount + laddersToActivate > allowedLimit) {
        await t.rollback();
        return errorResponse(
          res,
          new BadRequestError(
            `You can have a maximum of ${allowedLimit} active ladders for this subscription plan.`,
            400,
            ""
          ),
          req.url
        );
      }
    }

    // 4️⃣ Fetch account details ONCE
    const accountDetails = await dd_user_account_details.findOne({
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false
      },
      raw: true,
      transaction: t
    });

    if (!accountDetails) {
      await t.rollback();
      throw new Error("Account details not found");
    }

    // 5️⃣ Calculate total cash movement
    let totalCash = 0;

    userLadders.forEach((ladder) => {
      if (ladder.lad_status !== ladderStatus) {
        totalCash += Number(ladder.lad_cash_needed);
      }
    });

    // 6️⃣ Prepare updates
    const ladderUpdateData = {
      lad_status: ladderStatus,
      ...(ladderStatus === "ACTIVE"
        ? { lad_activate_time: new Date() }
        : { lad_inactivate_time: new Date() })
    };

    // 7️⃣ Bulk update ladders
    await dd_ladders_implementation.update(ladderUpdateData, {
      where: {
        lad_user_id: userId,
        lad_trading_mode: tradingMode,
        lad_deleted: false
      },
      transaction: t
    });

    // 8️⃣ Update account cash ONCE
    let accountUpdateData = {};

    if (ladderStatus === "INACTIVE") {
      accountUpdateData.account_cash_needed_for_inactive_ladders =
        convertToCurrency(
          accountDetails.account_cash_needed_for_inactive_ladders
        ) + convertToCurrency(totalCash);
    } else {
      accountUpdateData.account_cash_needed_for_inactive_ladders =
        convertToCurrency(
          accountDetails.account_cash_needed_for_inactive_ladders
        ) - convertToCurrency(totalCash);
    }

    await dd_user_account_details.update(accountUpdateData, {
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false
      },
      transaction: t
    });

    // 9️⃣ Commit transaction
    await t.commit();

    return successResponse(res, 200, "All ladders updated successfully");
  } catch (error) {
    await t.rollback();
    console.error("updateLadderImplementationAllLadderStatus error:", error);

    await create_user_activity(
      "Error from updateLadderImplementationAllLadderStatus",
      convertToUnits(req.userId),
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );

    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating ladders."
      ),
      req.url
    );
  }
};

const softDeleteLadderApi = async (req, res) => {
  try {
    const userId = req.userId;
    const { lad_id, minimumLimitPrice, timeInMinutes } = req.body;

    if (
      convertToUnits(timeInMinutes) < 1 ||
      convertToUnits(timeInMinutes) > 30
    ) {
      throw new BadRequestError(
        "Time in minutes must be greater than 1 minute & less than 30 minutes."
      );
    }
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        lad_user_id: userId,
        isDeleteLadImp: false
      }
    });

    if (!ladderDetails) {
      throw new NotFoundError("Ladder not found");
    }

    const tickerData = { tickerId: ladderDetails.lad_ticker_id };
    let price = null;
    if (ladderDetails.lad_trading_mode == "REAL") {
      const user = { broker: "AngelOne", userId: userId };
      const traTradingService = await TradingService.create(user);
      const ltp_data = await traTradingService.getLatestPrice(
        ladderDetails.lad_ticker_id
      );
      price = convertToCurrency(ltp_data.ltp);
    } else {
      price = await getCurrentPriceBasedOnTradingMode(ladderDetails.lad_trading_mode, tickerData, userId);
      price = convertToCurrency(price);
    }

    if (minimumLimitPrice >= price) {
      throw new BadRequestError("Minimum limit price must be less that current market price.");
    }

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: ladderDetails.lad_trading_mode }
    });

    const previousOrders = await dd_orders.findAll({
      where: {
        order_ladder_id: lad_id,
        order_status: "OPEN",
        isDeletedOrders: false
      },
      raw: true
    });

    if (previousOrders.length > 0) {
      if (ladderDetails.lad_trading_mode == "REAL") {
        await Promise.all(
          previousOrders.map(async (orderToCancel) => {
            try {
              if (orderToCancel.broker_gtt_id) {
                await cancelGTTRealOrder(orderToCancel);
              } else {
                await cancelRealOrder(orderToCancel);
              }
            } catch (err) {
              console.error("Error cancelling real order:", err);
            }
          })
        );
      } else {
        for (const order of previousOrders) {
          await cancelSimulatedOrder(order.order_id, res);
        }
      }
    }

    if (convertToUnits(ladderDetails.lad_current_quantity) == 0) {
      const lad_inactivate_time = new Date();
      await dd_ladders_implementation.update(
        {
          lad_deleted: 1,
          lad_status: "INACTIVE",
          lad_inactivate_time: lad_inactivate_time,
          lad_delete_time: lad_inactivate_time
        },
        { where: { lad_id: ladderDetails.lad_id } }
      );

      // let cashHoldingOrders = [];
      if (ladderDetails.lad_trading_mode === "REAL") {
        await dd_user_account_details.update(
          {
            account_unallocated_cash: Sequelize.literal(
              `account_unallocated_cash + ${convertToCurrency(
                ladderDetails.lad_cash_needed
              )}`
            ),
            account_cash_for_new_ladders: Sequelize.literal(
              `account_cash_for_new_ladders + ${convertToCurrency(
                ladderDetails.lad_cash_needed
              )}`
            ),
            account_cash_needed_for_active_ladders: Sequelize.literal(
              `account_cash_needed_for_active_ladders - ${convertToCurrency(
                ladderDetails.lad_cash_needed
              )}`
            )
          },
          {
            where: {
              account_user_id: userId,
              account_trading_mode: ladderDetails.lad_trading_mode,
              isAccountDetailsDeleted: false
            }
          }
        );
      } else {
        const lad_inactivate_time = new Date();
        await dd_ladders_implementation.update(
          {
            lad_deleted: 1,
            lad_status: "INACTIVE",
            lad_inactivate_time: lad_inactivate_time,
            lad_delete_time: lad_inactivate_time
          },
          { where: { lad_id: ladderDetails.lad_id } }
        );

        await dd_user_account_details.update(
          {
            account_unallocated_cash: Sequelize.literal(
              `account_unallocated_cash + ${convertToCurrency(
                ladderDetails.lad_cash_needed
              )}`
            ),
            account_cash_for_new_ladders: Sequelize.literal(
              `account_cash_for_new_ladders + ${convertToCurrency(
                ladderDetails.lad_cash_needed
              )}`
            ),
            account_cash_needed_for_active_ladders: Sequelize.literal(
              `account_cash_needed_for_active_ladders - ${convertToCurrency(
                ladderDetails.lad_cash_needed
              )}`
            )
          },
          {
            where: {
              account_user_id: userId,
              account_trading_mode: ladderDetails.lad_trading_mode,
              isAccountDetailsDeleted: false
            }
          }
        );
      }

      return successResponse(
        res,
        200,
        "Success",
        "ladder deleted successfully."
      );
    }

    const lastExecutedOrder = await dd_orders.findOne({
      attributes: ["order_id", "cumulative_executed_orders"],
      where: {
        order_ladder_id: ladderDetails.lad_id,
        order_status: "CLOSED",
        isDeletedOrders: false
      },
      raw: true,
      order: [["createdAt", "DESC"]]
    });

    const orderData = {
      order_type: "SELL",
      order_status: "OPEN",
      order_user_id: userId,
      order_position_id: ladderDetails.lad_position_id,
      order_automated: true,
      order_open_price: price,
      order_trading_mode: ladderDetails.lad_trading_mode,
      order_units: -ladderDetails.lad_current_quantity,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: ladderDetails.lad_ticker,
      order_follow_up: "NO_FOLLOW_UP",
      order_ladder_id: ladderDetails.lad_id,
      previous_ladder_order_id: ladderDetails.lad_recent_order_id,
      cumulative_executed_orders:
        lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
      recent_run: recentRun?.dataValues?.recent_run_id,
      order_lad_unsold_stocks_cash_gain: 0,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0,
      cumulative_executed_orders: 0
    };

    const previousTradeId = await findPreviousTradeId(
      ladderDetails.lad_id,
      userId,
      res
    );

    let sellOrderDetails = [];
    if (ladderDetails.lad_trading_mode === "REAL") {
      sellOrderDetails = await createRealTradingOrder(orderData);
      await createSellOrderTradeRelation(
        sellOrderDetails,
        ladderDetails,
        previousTradeId,
        res
      );
      const gradedOptions = {
        limitPrice: price,
        minimumLimitPrice: minimumLimitPrice,
        timeInMinutes: timeInMinutes,
        currentNumberOfSteps: 0
      };
      await addOrderToGradedLogicQueue(
        sellOrderDetails.createOrderList[0],
        gradedOptions
      );

      return successResponse(
        res,
        200,
        "Success",
        "Sell order for ladder successfully created."
      );
    } else {
      sellOrderDetails = await createOrder(
        orderData,
        orderData.order_trading_mode
      );
      await createSellOrderTradeRelation(
        sellOrderDetails,
        ladderDetails,
        previousTradeId,
        res
      );
      const gradedOptions = {
        limitPrice: price,
        minimumLimitPrice: minimumLimitPrice,
        timeInMinutes: timeInMinutes,
        currentNumberOfSteps: 0
      };
      await addOrderToGradedLogicQueue(
        sellOrderDetails.createOrderList[0],
        gradedOptions
      );
    }

    const order = {
      id: sellOrderDetails.createOrderList[0].order_id,
      units: sellOrderDetails.createOrderList[0].order_units,
      price: sellOrderDetails.createOrderList[0].order_open_price,
      productType: "LIMIT",
      orderType: sellOrderDetails.createOrderList[0].order_type,
      tickerId: sellOrderDetails.createOrderList[0].order_ticker_id,
      userId: userId,
      tradingMode: ladderDetails.lad_trading_mode
    };

    const brokerOrderDetails = await simulatedBroker(order);

    if (brokerOrderDetails.status == "Executed") {
      await checkSellOrderForLadder(
        userId,
        ladderDetails.lad_trading_mode,
        res
      );
      return successResponse(
        res,
        200,
        "Success",
        "ladder deleted successfully."
      );
    } else {
      return successResponse(
        res,
        200,
        "Success",
        "Sell order for ladder successfully created."
      );
    }
  } catch (error) {
    const userId = convertToUnits(req.userId);
    await create_user_activity(
      "Error from softDeleteLadderApi function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while saving Ladder Definition."
      ),
      req.url
    );
  }
};

const handleLadderStartStopStatus = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const requestedData = req.body;
    let ladderStartTradingMode = requestedData.reg_trading_status;
    let tradingMode = req.current_trading_mode;

    const userConfig = await dd_user_configurations.findOne({
      where: {
        reg_id: userId,
        trading_mode: tradingMode
      },
      raw: true
    });
    console.log("userConfig", userConfig);
    if (tradingMode === "REAL") {
      if (
        !userConfig.isQuestionSolvedInRealTrade &&
        !userConfig.webinar_otp_verified
      ) {
        return successResponse(
          res,
          200,
          "You are not allowed to start trading. Please solve the question in real trade and verify the webinar OTP.",
          { canStartTrading: false }
        );
      }

      if (!userConfig.isQuestionSolvedInRealTrade) {
        return successResponse(
          res,
          200,
          "You are not allowed to start trading. Please solve the question in real trade.",
          { canStartTrading: false }
        );
      }

      if (!userConfig.webinar_otp_verified) {
        return successResponse(
          res,
          200,
          "You are not allowed to start trading. Please verify the webinar OTP.",
          { canStartTrading: false }
        );
      }
    }
    console.log("tradingMode1001", tradingMode);

    const authStatus = await dd_broker.findOne({
      where: {
        reg_id: userId,
        broker_name: "AngelOne"
      },
      raw: true
    });

    if (tradingMode == "REAL" && authStatus?.auth_status == "not_authorized") {
      throw new AuthorizationError("Please authorize CDSL and NSDL first.");
    } else {
      if (ladderStartTradingMode) {
        await handleStartTradingMode(true, userId, tradingMode, res, req);
      } else {
        await handleStopTradingMode(false, userId, tradingMode, res);
      }
    }

    // return successResponse(res, 200, 'Success.')
  } catch (error) {
    const userId = convertToUnits(req.userId);
    await create_user_activity(
      "Error from handleLadderStartStopStatus function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(error.message, 500, error.description),
      req.url
    );
  }
};

const validateCash = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.userId);
    const requestedCashAllocation = req.body.lad_cash_allocated;

    const accountCashDetails = await dd_user_account_details.findOne({
      attributes: ["account_cash_for_new_ladders", "account_unallocated_cash"],
      where: {
        account_user_id: userId,
        isAccountDetailsDeleted: false,
        account_trading_mode: req.current_trading_mode
      },
      raw: true
    });

    console.log(
      "accountCashDetails",
      requestedCashAllocation,
      accountCashDetails
    );
    if (
      requestedCashAllocation >
      convertToCurrency(accountCashDetails.account_cash_for_new_ladders)
    ) {
      errorResponse(
        res,
        new BadRequestError(
          "Insufficient Cash in account to create this ladder, Please add sufficient funds to implement this ladder.",
          400,
          ""
        ),
        req.url
      );
    } else {
      next();
    }
  } catch (error) {
    console.log("error", error);
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from validateCash function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while saving Ladder Definition."
      ),
      req.url
    );
  }
};

const updateAccountAndLadderCash = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;
    const ladId = req.lad_id;

    const requestedCashAllocation = convertToCurrency(
      req.body.lad_cash_allocated
    );
    const accountDetails = await dd_user_account_details.findOne({
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false
      },
      raw: true
    });
    console.log("accountDetails---------");

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode }
    });
    await dd_ladders_implementation.update(
      { recent_run: recentRun?.dataValues?.recent_run_id },
      {
        where: {
          lad_user_id: userId,
          lad_trading_mode: tradingMode,
          lad_id: ladId
        }
      }
    );

    if (
      convertToCurrency(accountDetails.account_unallocated_cash) >=
      requestedCashAllocation
    ) {
      console.log("inside");
      //update in account table unallocated cash for trading and cash for new ladder
      //ex 10 lakh
      const newUnAllocatedCash =
        convertToCurrency(accountDetails.account_unallocated_cash) -
        requestedCashAllocation;
      const newAccountCashLeftForNewLadders =
        convertToCurrency(accountDetails.account_cash_for_new_ladders) -
        requestedCashAllocation;
      // const accountExtraCashLeft = convertToCurrency(accountDetails.account_extra_cash_left)
      // const newAccountExtraCashLeft = accountExtraCashLeft - extraCashLeftToBeUtilized
      const accountCashNeededForActiveLadders =
        convertToCurrency(
          accountDetails.account_cash_needed_for_active_ladders
        ) + requestedCashAllocation;
      //and or update  in account table add cash-needed
      const accountCashNeededForInactiveLadder = convertToCurrency(
        accountDetails.account_cash_needed_for_inactive_ladders
      );
      const newAccountCashNeededForInactiveLadder =
        accountCashNeededForInactiveLadder + requestedCashAllocation;
      const accountCashLeftInLadder = convertToCurrency(
        accountDetails.account_cash_left_in_ladders
      );
      const newAccountCashLeftInLadder =
        accountCashLeftInLadder + requestedCashAllocation;

      const isUpdated = await dd_user_account_details.update(
        {
          account_cash_needed_for_active_ladders:
            accountCashNeededForActiveLadders,
          account_cash_left_in_ladders: newAccountCashLeftInLadder,
          account_unallocated_cash: newUnAllocatedCash,
          account_cash_needed_for_inactive_ladders:
            newAccountCashNeededForInactiveLadder,
          account_cash_for_new_ladders: newAccountCashLeftForNewLadders
        },
        {
          where: {
            account_user_id: userId,
            account_trading_mode: tradingMode,
            isAccountDetailsDeleted: false
          }
        }
      );

      console.log("isUpdated", isUpdated);
    } else {
      //update in account table unallocated cash for trading and cash for new ladder pluse ladder extra cash
      //ex 10 lakh 5k
      const extraCashLeftToBeUtilized =
        requestedCashAllocation -
        convertToCurrency(accountDetails.account_unallocated_cash);
      const cashUtilizedFromUnallocatedCash =
        requestedCashAllocation - extraCashLeftToBeUtilized;
      const newAccountCashLeftForNewLadders =
        convertToCurrency(accountDetails.account_cash_for_new_ladders) -
        requestedCashAllocation;
      const accountExtraCashLeft = convertToCurrency(
        accountDetails.account_extra_cash_left
      );
      const newAccountExtraCashLeft =
        accountExtraCashLeft - extraCashLeftToBeUtilized;

      //and or update  in account table add cash-needed
      const accountCashNeededForInactiveLadder = convertToCurrency(
        accountDetails.account_cash_needed_for_inactive_ladders
      );
      const newAccountCashNeededForInactiveLadder =
        accountCashNeededForInactiveLadder + requestedCashAllocation;
      const accountCashLeftInLadder = convertToCurrency(
        accountDetails.account_cash_left_in_ladders
      );
      const newAccountCashLeftInLadder =
        accountCashLeftInLadder + cashUtilizedFromUnallocatedCash;

      await dd_user_account_details.update(
        {
          account_extra_cash_left: newAccountExtraCashLeft,
          account_cash_left_in_ladders: newAccountCashLeftInLadder,
          account_unallocated_cash: 0,
          account_cash_needed_for_inactive_ladders:
            newAccountCashNeededForInactiveLadder,
          account_cash_for_new_ladders: newAccountCashLeftForNewLadders
        },
        {
          where: {
            account_user_id: userId,
            account_trading_mode: tradingMode,
            isAccountDetailsDeleted: false
          }
        }
      );
    }
    await successResponse(res, 201, "Ladder created successfully");
  } catch (error) {
    console.log("error", error);
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from updateAccountAndLadderCash function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while saving Ladder Definition."
      ),
      req.url
    );
  }
};

const fetchAllActiveSimulationTickers = async (req, res) => {
  try {
    const tradingMode = req.current_trading_mode;
    let userId = convertToUnits(req.userId);

    const activeSimulationTickers = await dd_ladders_implementation.findAll({
      attributes: [
        "lad_ticker_id",
        [Sequelize.fn("MAX", Sequelize.col("lad_exchange")), "lad_exchange"],
        [Sequelize.fn("MAX", Sequelize.col("lad_ticker")), "lad_ticker"],
        [
          Sequelize.fn("MAX", Sequelize.col("lad_initial_buy_price")),
          "lad_initial_buy_price"
        ]
      ],
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_deleted: 0,
        lad_trading_mode: tradingMode,
        isDeleteLadImp: false
      },
      group: ["lad_ticker_id"],
      raw: true
    });

    for (const ticker of activeSimulationTickers) {
      ticker.lad_initial_buy_price = convertToCurrency(
        ticker.lad_initial_buy_price
      );

      const tickerData = { tickerId: ticker.lad_ticker_id };
      const simulatePrice = await getCurrentPriceBasedOnTradingMode(
        tradingMode,
        tickerData,
        userId
      );

      ticker.lad_current_price = convertToCurrency(simulatePrice);
      let allActiveLadderList = await dd_ladders_implementation.findAll({
        where: {
          lad_user_id: userId,
          lad_status: "ACTIVE",
          lad_ticker_id: ticker.lad_ticker_id,
          lad_deleted: false,
          isDeleteLadImp: false
        },
        raw: true
      });
      console.log("here is the allca", allActiveLadderList);
      const smallestStepSizeObject = allActiveLadderList.reduce(
        (minObj, currentObj) => {
          const currentStepSize = convertToCurrency(currentObj.lad_step_size);
          return currentStepSize < convertToCurrency(minObj.lad_step_size)
            ? currentObj
            : minObj;
        }
      );
      console.log("step", smallestStepSizeObject);
      ticker.lad_step_size = convertToCurrency(
        smallestStepSizeObject.lad_step_size
      );
    }

    return successResponse(
      res,
      200,
      "Active ladders retrieved successfully.",
      activeSimulationTickers
    );
  } catch (error) {
    console.log("error-", error);
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from fetchAllActiveSimulationTickers function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching All Active Simulation Tickers."
      ),
      req.url
    ); // Added error message for clarity
  }
};

const mergeLadders = async (req, res) => {
  try {
    const user_id = req.userId;
    const tradingMode = req.current_trading_mode;
    const { ladder_ids, merge_ladder_data } = req.body;
    if (!ladder_ids || ladder_ids.length < 2) {
      throw new BadRequestError(
        "At least two ladder IDs are required to merge."
      );
    }

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: user_id, trading_mode: tradingMode }
    });

    const fetchLadders = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: user_id,
        lad_id: ladder_ids
      }
    });

    const ladder1 = fetchLadders[0];
    const ladder2 = fetchLadders[1];

    const isInitialBuyExecutedOfLadder1 = ladder1?.lad_initial_buy_executed ? false : true;
    const isInitialBuyExecutedOfLadder2 = ladder2?.lad_initial_buy_executed ? false : true;
    if (isInitialBuyExecutedOfLadder1 && isInitialBuyExecutedOfLadder2) {
      throw new BadRequestError("Merge ladder can not be possible, because initial buy order of one of the ladder is not executed");
    }

    const totalCashGain =
      (Number(fetchLadders[0]?.lad_cash_gain) || 0) +
      (Number(fetchLadders[1]?.lad_cash_gain) || 0);

    const newLadderName = await createLadderName(
      user_id,
      fetchLadders[0].lad_ticker_id
    );
    const lad_delete_time = new Date();
    await dd_ladders_implementation.update(
      {
        lad_deleted: true,
        lad_status: "INACTIVE",
        lad_delete_time: lad_delete_time,
        lad_inactivate_time: lad_delete_time,
        lad_current_status: "MODIFIED"
      },
      { where: { lad_id: ladder_ids, lad_user_id: user_id } }
    );

    const previousOrders = await dd_orders.findAll({
      where: {
        order_status: "OPEN",
        order_ladder_id: { [Op.in]: ladder_ids },
        order_user_id: user_id,
        isDeletedOrders: false
      },
      raw: true
    });

    if (tradingMode == "REAL") {
      await Promise.all(
        previousOrders.map(async (orderToCancel) => {
          if (orderToCancel.broker_gtt_id) {
            await cancelGTTRealOrder(orderToCancel);
          } else {
            await cancelRealOrder(orderToCancel);
          }
        })
      );
    } else {
      for (const order of previousOrders) {
        await cancelSimulatedOrder(order.order_id, res);
      }
    }

    const stm = new Stm();
    const calculateValues = stm.mergeTwoLadder(ladder1, ladder2);
 
    const P3 = convertToCurrency(calculateValues.newLastTradePrice);
    const T3 = convertToCurrency(calculateValues.newTargetPrice);
    const P03 = convertToCurrency(calculateValues.newInitialBuyPrice);
    const Na3 = convertToCurrency(calculateValues.newNumberOfStepsAbove);
    const D3 = convertToUnits(calculateValues.newOrderSize);
    const S3 = convertToCurrency(calculateValues.newStepSize);
    const nb3 = convertToCurrency(calculateValues.newNumberOfStepsBelow);

    const newCurrentFutureStockToBuy = convertToCurrency(calculateValues.newFutureStockToBuy);
    const cashNeededForCurrentOrder = convertToCurrency(calculateValues.newCashNeeded);

    const oldCashNeededSum = convertToCurrency(ladder1.lad_cash_needed) + convertToCurrency(ladder2.lad_cash_needed);
    const differenceInPrevAndCurrentCashNeededOfALadder = cashNeededForCurrentOrder - oldCashNeededSum;
    const updateData = {
      account_cash_needed_for_active_ladders: differenceInPrevAndCurrentCashNeededOfALadder,
    };
    await dd_user_account_details.increment(updateData, { where: { account_user_id: user_id, account_trading_mode: tradingMode, isAccountDetailsDeleted: false }, raw: true })

    merge_ladder_data.lad_user_id = user_id;
    merge_ladder_data.merged_with_lad_ids = ladder_ids;
    merge_ladder_data.lad_target_price = T3
    merge_ladder_data.lad_initial_buy_price = P03
    merge_ladder_data.lad_default_buy_sell_quantity = D3
    merge_ladder_data.lad_step_size = S3;
    merge_ladder_data.lad_num_of_steps_below = nb3;
    merge_ladder_data.lad_num_of_steps_above = Na3;
    merge_ladder_data.lad_name = newLadderName;
    merge_ladder_data.lad_cash_needed = cashNeededForCurrentOrder;
    merge_ladder_data.lad_cash_gain = totalCashGain;
    merge_ladder_data.future_stock_to_buy = newCurrentFutureStockToBuy;
    merge_ladder_data.lad_last_trade_order_price = P3;
    merge_ladder_data.lad_initial_buy_executed = 1;
    merge_ladder_data.lad_cash_assigned = merge_ladder_data.lad_cash_allocated;
    merge_ladder_data.lad_cash_left = convertToCurrency(ladder1.lad_cash_left) + convertToCurrency(ladder2.lad_cash_left);
    merge_ladder_data.lad_exchange = ladder1.lad_exchange;
    merge_ladder_data.lad_status = "ACTIVE";
    const time_stamp = new Date();
    if (merge_ladder_data.lad_status == "ACTIVE") {
      merge_ladder_data.lad_activate_time = time_stamp;
    } else if (merge_ladder_data.lad_status == "INACTIVE") {
      merge_ladder_data.lad_inactivate_time = time_stamp;
    }

    const mergedLadder = await dd_ladders_implementation.create(
      merge_ladder_data
    );

    await dd_trades.update(
      {
        trade_ladder_name: newLadderName,
        trade_ladder_id: mergedLadder.lad_id,
      },
      { where: { trade_ladder_id: ladder_ids, trade_user_id: user_id } }
    );

    const mergeLadderTrades = await dd_trades.findAll({
      where: {
        trade_ladder_id: mergedLadder.lad_id,
        trade_status: "UNSETTLED"
      }
    });

    async function updateTradDetails(currId, tradeId) {
      await dd_trades.update(
        { trade_previous_trade_id: currId },
        {
          where: {
            trade_ladder_id: mergedLadder.lad_id,
            trade_id: tradeId,
            trade_status: "UNSETTLED"
          },
          raw: true
        }
      );
    }

    let currTradeId = null;
    for (let index = 0; index < mergeLadderTrades.length; index++) {
      await updateTradDetails(currTradeId, mergeLadderTrades[index].trade_id);
      currTradeId = mergeLadderTrades[index].trade_id;
      if (index === mergeLadderTrades.length - 1) {
        const tradeId = mergeLadderTrades[index].trade_id;
        mergedLadder.lad_recent_trade_id = tradeId;
        await mergedLadder.save();
      }
    }

    currTradeId = null;
    for (const tradeDetail of mergeLadderTrades.reverse()) {
      const currId = currTradeId;
      await dd_trades.update(
        { next_trade_id: currId },
        {
          where: {
            trade_id: tradeDetail.trade_id,
            trade_ladder_id: mergedLadder.lad_id,
            trade_status: "UNSETTLED"
          },
          raw: true
        }
      );
      currTradeId = tradeDetail.trade_id;
    }

    await create_user_activity(
      `Merged ladder Ids: ${ladder_ids[0]} and ${ladder_ids[1]} to create ${mergedLadder.lad_id}`,
      user_id,
      mergedLadder.lad_id,
      {},
      "Fetch Details",
      3,
      null,
      res
    );

    let mergedLadderId = mergedLadder.lad_id;
    await create_user_activity(
      `Calculated merge ladder parameters: \nlad_initial_buy_quantity: ${merge_ladder_data.lad_initial_buy_quantity}\nlad_default_buy_sell_quantity: ${merge_ladder_data.lad_default_buy_sell_quantity}\nlad_target_price: ${merge_ladder_data.lad_target_price}\nlad_num_of_steps_above: ${merge_ladder_data.lad_num_of_steps_above}\nlad_num_of_steps_below: ${merge_ladder_data.lad_num_of_steps_below}\nlad_cash_needed: ${merge_ladder_data.lad_cash_needed}\nlad_initial_buy_price: ${merge_ladder_data.lad_initial_buy_price}\nlad_current_quantity: ${merge_ladder_data.lad_current_quantity}\nlad_step_size: ${merge_ladder_data.lad_step_size}\ntarget_price_multiplier: ${merge_ladder_data.target_price_multiplier}`,
      user_id,
      mergedLadderId,
      {},
      "Calculate Details",
      2,
      null
    );

    await dd_ladders_implementation.update(
      { recent_run: recentRun?.dataValues?.recent_run_id },
      {
        where: {
          lad_id: mergedLadderId,
          lad_user_id: user_id,
          lad_trading_mode: tradingMode
        }
      }
    );

    const previousTradeId = await findPreviousTradeId(
      mergedLadderId,
      user_id,
      res
    );

    const sellOrderData = {
      order_ladder_name: newLadderName,
      order_type: "SELL",
      order_status: "OPEN",
      order_user_id: user_id,
      order_position_id: merge_ladder_data.lad_position_id,
      order_automated: true,
      order_ladder_id: mergedLadderId,
      order_open_price:
        convertToCurrency(P3) +
        convertToCurrency(merge_ladder_data.lad_step_size),
      order_trading_mode: merge_ladder_data.lad_trading_mode,
      order_units: -merge_ladder_data.lad_default_buy_sell_quantity,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: merge_ladder_data.lad_exchange,
      order_ticker_id: merge_ladder_data.lad_ticker_id,
      order_stock_name: merge_ladder_data.lad_ticker,
      order_follow_up: "Buy&Sell",
      previous_ladder_order_id: null,
      cumulative_executed_orders: 0,
      order_lad_unsold_stocks_cash_gain: 0.0,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0
    };

    let sellOrderDetails = [];
    if (tradingMode == "REAL") {
      let { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
        cashHoldingOrder(
          convertToCurrency(mergedLadder.lad_cash_needed),
          convertToCurrency(mergedLadder.lad_initial_buy_price)
        );
      let buyHoldingOrderObject = {
        order_type: "BUY",
        order_status: "OPEN",
        order_ladder_name: mergedLadder.lad_name,
        order_user_id: user_id,
        order_position_id: sellOrderData.order_position_id,
        order_ladder_id: sellOrderData.order_ladder_id,
        order_automated: 1,
        order_open_price: actualLowerBuyOrderPrice,
        order_trading_mode: sellOrderData.order_trading_mode,
        order_units: unitsToBuyAtLowerPrice,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: sellOrderData.order_exchange,
        order_ticker_id: sellOrderData.order_ticker_id,
        order_stock_name: sellOrderData.order_stock_name,
        previous_ladder_order_id: null,
        order_follow_up: "Cash_holding_order",
        cumulative_executed_orders: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0
      };

      await createRealCashHoldingOrder(buyHoldingOrderObject);
      // await modifyRealCashHoldingOrder(buyHoldingOrderObject);
      sellOrderDetails = await createRealTradingOrder(sellOrderData);
    } else {
      sellOrderDetails = await createOrder(
        sellOrderData,
        merge_ladder_data.lad_trading_mode
      );
    }

    await createSellOrderTradeRelation(
      sellOrderDetails,
      mergedLadder,
      previousTradeId,
      res
    );

    await dd_orders.update(
      { recent_run: recentRun?.dataValues?.recent_run_id },
      {
        where: {
          order_id: sellOrderDetails?.createOrderList[0]?.order_id,
          order_user_id: user_id,
          order_trading_mode: merge_ladder_data.lad_trading_mode
        }
      }
    );

    const buyOrderData = {
      order_ladder_name: newLadderName,
      order_type: "BUY",
      order_status: "OPEN",
      order_user_id: user_id,
      order_position_id: merge_ladder_data.lad_position_id,
      order_automated: true,
      order_ladder_id: mergedLadderId,
      order_open_price:
        convertToCurrency(P3) -
        convertToCurrency(merge_ladder_data.lad_step_size),
      order_trading_mode: merge_ladder_data.lad_trading_mode,
      order_units: merge_ladder_data.lad_default_buy_sell_quantity,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: merge_ladder_data.lad_exchange,
      order_ticker_id: merge_ladder_data.lad_ticker_id,
      order_stock_name: merge_ladder_data.lad_ticker,
      order_follow_up: "Buy&Sell",
      previous_ladder_order_id: null,
      cumulative_executed_orders: 0,
      order_lad_unsold_stocks_cash_gain: 0.0,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0
    };

    let buyOrderDetails = [];
    if (tradingMode == "REAL") {
      buyOrderDetails = await createRealTradingOrder(buyOrderData);
    } else {
      buyOrderDetails = await createOrder(
        buyOrderData,
        merge_ladder_data.lad_trading_mode
      );
    }

    await createBuyOrderTradeRelation(
      buyOrderDetails,
      mergedLadder,
      previousTradeId,
      res
    );

    await create_user_activity(
      `BUY & SELL order created for ladder, ladderId ${mergedLadderId}\nBUY Price And Qty: ${convertToCurrency(
        buyOrderDetails.createOrderList[0].order_open_price
      )} and ${convertToCurrency(
        buyOrderDetails.createOrderList[0].order_units
      )}\nSELL Price And Qty: ${convertToCurrency(
        sellOrderDetails.createOrderList[0].order_open_price
      )} and ${convertToCurrency(sellOrderDetails.createOrderList[0].order_units)}`,
      user_id,
      mergedLadderId,
      {},
      "Fetch Details & Steps",
      3,
      null
    );

    await dd_orders.update(
      { recent_run: recentRun?.dataValues?.recent_run_id },
      {
        where: {
          order_id: buyOrderDetails?.createOrderList[0]?.order_id,
          order_user_id: user_id,
          order_trading_mode: merge_ladder_data.lad_trading_mode
        }
      }
    );
    let jsonData = {};
    jsonData.ladder_01 = fetchLadders[1].lad_name;
    jsonData.ladder_02 = fetchLadders[0].lad_name;
    await create_user_activity(
      "Created a merged ladder: " +
        fetchLadders[0].lad_ticker +
        " " +
        newLadderName,
      user_id,
      mergedLadderId,
      jsonData,
      "Merged Ladder",
      1,
      null,
      res
    );

    await successResponse(res, 201, "Ladder successfully merged");
  } catch (error) {
    console.log("merge ladder error-", error);
    const userId = req.params.id;
    await create_user_activity(
      "Error from mergeLadders function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(res, error, req.url);
  }
};

const reorderSelectedStocks = async (req, res) => {
  const userId = convertToUnits(req.userId);
  const tradingMode = req.current_trading_mode;
  const { reordered_stocks_ids } = req.body;

  if (
    !Array.isArray(reordered_stocks_ids) ||
    reordered_stocks_ids.length === 0
  ) {
    return res
      .status(400)
      .json({ error: "orderedIds must be a non-empty array" });
  }

  try {
    await sequelizeInstance.transaction(async (t) => {
      await Promise.all(
        reordered_stocks_ids.map((ss_ticker_id, index) =>
          dd_selected_stocks.update(
            { sort_order: index + 1 },
            {
              where: {
                ss_ticker_id,
                ss_reg_id: userId,
                ss_removed: 0,
                isDeletedSelectedStocks: false,
                trading_mode: tradingMode
              },
              transaction: t
            }
          )
        )
      );
    });

    return res.json({ message: "Selected stocks reordered successfully" });
  } catch (error) {
    console.error("Error reordering stocks:", error);
    return res.status(500).json({ error: "Failed to reorder selected stocks" });
  }
};

const downloadLadderCsv = async (req, res) => {
  try {
    const userId = req.userId;
    let laddder_data = await dd_ladders_implementation.findAll({
      attributes: [
        "lad_ticker",
        "lad_name",
        "lad_status",
        "lad_initial_buy_price",
        "lad_initial_buy_quantity",
        "lad_target_price",
        "lad_minimum_price",
        "lad_step_size",
        "lad_default_buy_sell_quantity",
        "lad_cash_gain",
        "lad_cash_left",
        "lad_trading_mode",
        "lad_exchange"
      ],
      where: {
        lad_user_id: userId,
        lad_trading_mode: req.current_trading_mode,
        isDeleteLadImp: false
      },
      raw: true
    });
    // // let output=   laddder_data.map((ele, index) => {
    // //     return ele.dataValues

    // //  });
    if (laddder_data.length == 0) {
      return errorResponse(
        res,
        new NotFoundError(
          "No ladder data available to generate a CSV file.",
          404,
          "Please ensure that your search criteria are correct or that the ladder data exists. If you need assistance with creating ladder data or have any queries, please contact support."
        ),
        req.url
      );
    }
    let filteredCsvLadData = [];

    let i = 0;
    while (i < laddder_data.length) {
      let tempObj = {};
      // tempObj.
      // console.log(data[i])
      //changes 29-09-23 As per prateek sir
      //data[0].ladder_data[0].cash_status= `${data[0].ladder_data[0].lad_cash_gain_for_initial_purchase} spent from ${data[0].ladder_data[0].lad_cash_left}`
      tempObj.No = i + 1;
      tempObj.ladder_name = `${laddder_data[i].lad_ticker} ${laddder_data[i].lad_ladder_name}`;
      tempObj.ladder_status = laddder_data[i].lad_status;
      tempObj.Initial_purchase_price = laddder_data[i].lad_initial_buy_price;
      tempObj.Initial_purchase_quantity =
        laddder_data[i].lad_initial_buy_quantity;
      tempObj.Target_price = laddder_data[i].lad_target_price;
      tempObj.Minimum_price = laddder_data[i].lad_minimum_price;
      tempObj.Step_size = laddder_data[i].lad_step_size;
      tempObj.Default_Buy_Sell_quantity =
        laddder_data[i].lad_default_buy_sell_quantity;
      // tempObj.Default_Buy_Sell_quantity = laddder_data[i].lad_default_buy_sell_quantit

      tempObj.Cash_spent =
        laddder_data[i].continue_trading_after_hitting_target_price == true
          ? parseFloat(laddder_data[i].lad_cash_gain)
              // parseFloat(laddder_data[i].lad_cash_gain_for_new_stock)
              .toFixed(2)
          : (0).toFixed(2);
      tempObj.Remaining_cash = laddder_data[i].lad_cash_left;
      // delete data[i].ladder_data[0].lad_cash_gain_for_initial_purchase
      // delete data[i].ladder_data[0].lad_cash
      // delete data[i].ladder_data[0].lad_cash_left

      filteredCsvLadData.push(tempObj);
      i++;
    }
    //  console.log("ladder--data-->", laddder_data)
    console.log("filtered ladder--data-->", filteredCsvLadData);
    // const userData = await dd_registrations.findOne({ where: { reg_id: convertToUnits(userId) } ,raw:true})
    // let userEmail = userDetails.reg_email
    // // console.log(userEmail)
    // let emailSubject = "user ladder Details"

    const userDetails = await dd_registrations.findOne({
      where: { reg_id: convertToUnits(userId) },
      raw: true
    });
    let userData = {};
    userData.email = userDetails.reg_email;
    userData.name = userDetails.reg_username;
    userData.message = `A CSV document is attached containing user Ladder records.
                Thank you for choosing our services. If you have any questions or require further assistance, please do
                not hesitate to contact us`;
    // console.log(userEmail)
    // console.log(userData)
    const otherAttachments = [
      {
        filename: "csvLogo.png",
        path: global.__basedir + "/assets/csvLogo.png",
        cid: "csvLogo@123"
      }
    ];
    let emailSubject = "User-Ladder-CSV";
    let fileName = `${userDetails.reg_username}-Ladder`;
    let selectedTemplate = "analytics";

    if (filteredCsvLadData.length == 0) {
      return errorResponse(
        res,
        new BadRequestError(
          "No ladder data found",
          400,
          "We could not find any ladder data matching your request."
        ),
        req.url
      );
    }
    // nodemailer.nodemailer(output, emailSubject, userEmail)
    nodemailer.nodemailer(
      filteredCsvLadData,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );
    return successResponse(res, 200, "Success", {
      description: "Email successfully sent to your registered email address.",
      suggestion:
        "Please check your email inbox to ensure you received the email. If you do not see the email, check your spam folder or contact support if further assistance is needed."
    });
  } catch (err) {
    await create_user_activity(
      "Error from downloadLadderCsv function",
      null,
      null,
      { error: err.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        "Internal Server Error",
        500,
        "An unexpected error occurred on the server."
      ),
      req.url
    );
  }
};

const updateLadderOrderSize = async (req, res) => {
  try {
    const tradingMode = req.current_trading_mode;
    const {
      lad_id,
      lad_default_buy_sell_quantity,
      lad_cash_needed,
      lad_num_of_steps_above,
      lad_num_of_steps_below,
      lad_step_size
    } = req.body;
    const { userId } = req;
    const id = userId;

    const ladder = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        lad_user_id: id
      }
    });

    const isInitialBuyExecuted = ladder?.lad_initial_buy_executed ? false : true;
    if (isInitialBuyExecuted) {
      throw new BadRequestError("Order size can not be changed, because initial buy order is not executed");
    }

    const orderDetails = await dd_orders.findAll({
      where: {
        order_user_id: id,
        order_ladder_id: lad_id,
        order_status: "OPEN",
        isDeletedOrders: false
      },
      raw: true
    });

    for (const order of orderDetails) {
      if (order.order_follow_up == "MODIFY_TARGET") {
        throw new BadRequestError("Order size can not be changed right now, because modify target order is still open")
      }
      else if (order.order_follow_up == "ADD_CASH") {
        throw new BadRequestError("Order size can not be changed right now, because add-cash to ladder order is still open")
      }
      else if (order.order_follow_up == "WITHDRAW_CASH") {
        throw new BadRequestError("Order size can not be changed right now, because add-cash to ladder order is still open")
      }
    }

    const ladderObject = {
      lad_step_size: lad_step_size,
      lad_default_buy_sell_quantity: lad_default_buy_sell_quantity,
      lad_num_of_steps_above: lad_num_of_steps_above,
      lad_num_of_steps_below: lad_num_of_steps_below,
    };

    const stm = new Stm();
    const calculatedValues = stm.modifyOrderSize(ladder, lad_default_buy_sell_quantity);
    const p = convertToCurrency(calculatedValues.newInitialBuyPrice);
    const d = convertToUnits(calculatedValues.newOrderSize);
    const s = convertToCurrency(calculatedValues.newStepSize);
    const nb = calculatedValues.newNumberOfStepsBelow;
    const newT = convertToCurrency(ladder.lad_target_price);
    const k = convertToCurrency(newT) / convertToCurrency(p);
    const fstb = calculatedValues.newFutureStockToBuy;

    const cashNeededForCurrentOrder = calculatedValues.newCashNeeded;
    ladderObject.lad_cash_needed = cashNeededForCurrentOrder;
    ladderObject.future_stock_to_buy = fstb;
    ladderObject.lad_step_size = s;
    ladderObject.lad_num_of_steps_above = calculatedValues.newNumberOfStepsAbove;
    ladderObject.lad_num_of_steps_below = calculatedValues.newNumberOfStepsBelow;

    const previousCashNeeded = convertToCurrency(ladder.lad_cash_needed);
    const differenceInPrevAndCurrentCashNeededOfALadder = cashNeededForCurrentOrder - previousCashNeeded;
    const updateData = { account_cash_needed_for_active_ladders: differenceInPrevAndCurrentCashNeededOfALadder };
    await dd_user_account_details.increment(updateData, { where: { account_user_id: id, account_trading_mode: tradingMode, isAccountDetailsDeleted: false }, raw: true })

    const currentTime = new Date();

    const createLadderObject = {
      "lad_ticker_id": ladder.lad_ticker_id,
      "lad_user_id": ladder.lad_user_id,
      "lad_definition_id": ladder.lad_definition_id,
      "lad_position_id": ladder.lad_position_id,
      "lad_ticker": ladder.lad_ticker,
      "lad_name": ladder.lad_name,
      "lad_status": ladder.lad_status,
      "lad_ticker_id": ladder.lad_ticker_id,
      "lad_exchange": ladder.lad_exchange,
      "lad_trading_mode": ladder.lad_trading_mode,
      "lad_cash_allocated": ladder.lad_cash_allocated,
      "lad_cash_gain": ladder.lad_cash_gain,
      "lad_cash_assigned": ladder.lad_cash_assigned,
      "lad_cash_left": ladder.lad_cash_left,
      "lad_last_trade_price": ladder.lad_last_trade_price,
      "lad_last_trade_order_price": ladder.lad_last_trade_order_price,
      "lad_minimum_price": ladder.lad_minimum_price,
      "lad_extra_cash_generated": ladder.lad_extra_cash_generated,
      "lad_realized_profit": ladder.lad_realized_profit,
      "lad_initial_buy_quantity": convertToUnits(ladder.lad_current_quantity),
      "lad_default_buy_sell_quantity": convertToUnits(d),
      "lad_target_price": convertToCurrency(newT),
      "lad_minimum_price": 0,
      "lad_num_of_steps_above": convertToCurrency(ladderObject.lad_num_of_steps_above),
      "lad_num_of_steps_below": nb,
      "lad_step_size": convertToCurrency(s),
      "lad_cash_needed": convertToCurrency(cashNeededForCurrentOrder),
      "lad_initial_buy_price": convertToCurrency(p),
      "target_price_multiplier": k,
      "lad_unsold_stock_cash_gain": ladder.lad_unsold_stock_cash_gain,
      "lad_current_quantity": convertToUnits(ladder.lad_current_quantity),
      "lad_initial_buy_executed": ladder.lad_initial_buy_executed,
      "time_to_recover_investment_in_years": ladder.time_to_recover_investment_in_years,
      "time_to_recover_losses_in_days": ladder.time_to_recover_losses_in_days,
      "no_of_trades_per_month": ladder.no_of_trades_per_month,
      "amount_already_recovered": ladder.amount_already_recovered,
      "lad_executed_orders": ladder.lad_executed_orders,
      "lad_open_orders": ladder.lad_open_orders,
      "lad_recent_trade_id": ladder.lad_recent_trade_id,
      "lad_reinvest_extra_cash": ladder.lad_reinvest_extra_cash,
      "continue_trading_after_hitting_target_price": ladder.continue_trading_after_hitting_target_price,
      "lad_recent_order_id": ladder.lad_recent_order_id,
      "no_of_orders": ladder.no_of_orders,
      "recent_run": ladder.recent_run,
      "lad_initial_order_executed_time": ladder.lad_initial_order_executed_time,
      "total_tax_cost": ladder.total_tax_cost,
      "estimated_brokerage_cost": ladder.estimated_brokerage_cost || 0.0,
      "actual_brokerage_cost": ladder.actual_brokerage_cost || 0.0,
      "estimated_extra_cash_per_month": ladder.estimated_extra_cash_per_month || 0.0,
      "future_stock_to_buy": convertToCurrency(fstb),
      "lad_activate_time": currentTime
    }

    const newLadderDetails = await dd_ladders_implementation.create(createLadderObject);

    await dd_ladders_implementation.update(
      {
        lad_current_status: "MODIFIED",
        lad_status: "INACTIVE",
        lad_inactivate_time: currentTime,
        lad_deleted: true
      },
      { where: { lad_id: ladder.lad_id } }
    );

    await dd_trades.update(
      { trade_ladder_id: newLadderDetails.lad_id },
      {
        where: {
          trade_ladder_id: ladder.lad_id,
          trade_status: "UNSETTLED"
        },
        raw: true
      }
    );

    if (newLadderDetails) {
      // Cancel both the buy sell order
      const previousOrders = await dd_orders.findAll({
        where: {
          order_user_id: id,
          order_ladder_id: lad_id,
          order_status: "OPEN",
          isDeletedOrders: false
        },
        raw: true
      });

      if (tradingMode == "REAL") {
        await Promise.all(
          previousOrders.map(async (orderToCancel) => {
            if (orderToCancel.broker_gtt_id) {
              await cancelGTTRealOrder(orderToCancel);
            } else {
              await cancelRealOrder(orderToCancel);
            }
          })
        );
      } else {
        for (const order of previousOrders) {
          await cancelSimulatedOrder(order.order_id, res);
        }
      }

      const ladderDetails = await dd_ladders_implementation.findByPk(
        newLadderDetails.lad_id,
        { raw: true }
      );

      await create_user_activity(
        `Going to cancel all OPEN order after updating target price of ladder: ${ladder.lad_id}.`,
        id,
        ladder.lad_id,
        {},
        "Calculate Details",
        3,
        null,
        res
      );

      const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
        newLadderDetails.lad_id
      );
      console.log(ladderDefaultBuySellQty, "fetchDefaultBuySellQtyOfLadder");
      const ladderStepSize = await fetchLadderStepSize(newLadderDetails.lad_id);

      const lastExecutedOrder = await dd_orders.findOne({
        where: {
          order_ladder_id: ladder.lad_id,
          order_status: "CLOSED",
          isDeletedOrders: false,
          order_follow_up: "Buy&Sell"
        },
        raw: true,
        order: [["createdAt", "DESC"]]
      });

      const orderBaseData = {
        order_ladder_name: newLadderDetails.lad_name,
        order_status: "OPEN",
        order_user_id: id,
        order_position_id: newLadderDetails.lad_position_id,
        order_ladder_id: newLadderDetails.lad_id,
        order_automated: 1,
        order_trading_mode: newLadderDetails.lad_trading_mode,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: newLadderDetails.lad_exchange,
        order_ticker_id: newLadderDetails.lad_ticker_id,
        order_stock_name: newLadderDetails.lad_ticker,
        previous_ladder_order_id: lastExecutedOrder?.previous_ladder_order_id ? lastExecutedOrder?.previous_ladder_order_id : null,
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0
      };
      const sellOrderData = {
        ...orderBaseData,
        order_type: "SELL",
        order_units: -ladderDefaultBuySellQty,
        order_open_price:
          convertToCurrency(p) + convertToCurrency(ladderStepSize)
      };
      const buyOrderData = {
        ...orderBaseData,
        order_type: "BUY",
        order_units: ladderDefaultBuySellQty,
        order_open_price:
          convertToCurrency(p) - convertToCurrency(ladderStepSize)
      };

      const previousTradeId = await findPreviousTradeId(
        newLadderDetails.lad_id,
        id,
        res
      );

      if (tradingMode == "REAL") {
        const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
          cashHoldingOrder(
            convertToCurrency(newLadderDetails.lad_cash_needed),
            convertToCurrency(newLadderDetails.lad_initial_buy_price)
          );
        const buyHoldingOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: newLadderDetails.lad_name,
          order_user_id: id,
          order_position_id: orderBaseData.order_position_id,
          order_ladder_id: orderBaseData.order_ladder_id,
          order_automated: 1,
          order_open_price: actualLowerBuyOrderPrice,
          order_trading_mode: orderBaseData.order_trading_mode,
          order_units: unitsToBuyAtLowerPrice,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: orderBaseData.order_exchange,
          order_ticker_id: orderBaseData.order_ticker_id,
          order_stock_name: orderBaseData.order_stock_name,
          previous_ladder_order_id: null,
          order_follow_up: "Cash_holding_order",
          cumulative_executed_orders: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0
        };

        await createRealCashHoldingOrder(buyHoldingOrderObject);

        const sellOrderPlaced = await createRealTradingOrder(sellOrderData);
        await createSellOrderTradeRelation(
          sellOrderPlaced,
          newLadderDetails,
          previousTradeId,
          res
        );

        const buyOrderPlaced = await createRealTradingOrder(buyOrderData);
        await createBuyOrderTradeRelation(
          buyOrderPlaced,
          newLadderDetails,
          previousTradeId,
          res
        );

        let type = "Open Order";
        let jsonData = {};
        jsonData.sell_entry = convertToCurrency(
          sellOrderPlaced.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(
          sellOrderPlaced.createOrderList[0].order_units
        );
        await create_user_activity(
          `${sellOrderPlaced.createOrderList[0].order_stock_name} (${sellOrderPlaced.createOrderList[0].order_exchange}) Sell Order Created. ${sellOrderPlaced.createOrderList[0].order_id}`,
          sellOrderPlaced.createOrderList[0].order_user_id,
          sellOrderPlaced.createOrderList[0].order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
        type = "Open Order";
        jsonData = {};
        jsonData.buy_entry = convertToCurrency(
          buyOrderPlaced.createOrderList[0].order_open_price
        );
        jsonData.buyQuantity = convertToUnits(
          buyOrderPlaced.createOrderList[0].order_units
        );
        await create_user_activity(
          `${buyOrderPlaced.createOrderList[0].order_stock_name} (${buyOrderPlaced.createOrderList[0].order_exchange}) Buy Order Created. ${buyOrderPlaced.createOrderList[0].order_id}`,
          buyOrderPlaced.createOrderList[0].order_user_id,
          buyOrderPlaced.createOrderList[0].order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
        await successResponse(res, 201, "Ladder successfully updated");
      } else {
        const sellOrderDetails = await createOrder(
          sellOrderData,
          newLadderDetails.lad_trading_mode
        );

        await createSellOrderTradeRelation(
          sellOrderDetails,
          newLadderDetails,
          previousTradeId,
          res
        );

        let type = "Open Order";
        let jsonData = {};
        jsonData.sell_entry = convertToCurrency(
          sellOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(sellOrderData.order_units);
        await create_user_activity(
          `${sellOrderData.order_stock_name} (${sellOrderData.order_exchange}) Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
          sellOrderData.order_user_id,
          sellOrderData.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        const buyorderDetails = await createOrder(
          buyOrderData,
          ladderDetails.lad_trading_mode
        );

        await createBuyOrderTradeRelation(
          buyorderDetails,
          ladderDetails,
          previousTradeId,
          res
        );

        type = "Open Order";
        jsonData = {};
        jsonData.buy_entry = convertToCurrency(
          buyorderDetails.createOrderList[0].order_open_price
        );
        jsonData.buyQuantity = convertToUnits(buyOrderData.order_units);
        await create_user_activity(
          `${buyOrderData.order_stock_name} (${buyOrderData.order_exchange}) Buy Order Created. ${buyorderDetails.createOrderList[0].order_id}`,
          buyOrderData.order_user_id,
          buyOrderData.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        await successResponse(res, 201, "Ladder successfully updated");
      }
    } else {
      return errorResponse(
        res,
        new BadRequestError("Failed to modified ladder", 400, ""),
        req.url
      );
    }
  } catch (error) {
    const userId = req.params.id;
    await create_user_activity(
      "Error from updateLadderOrderSize function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating Ladder Order Size."
      ),
      req.url
    );
  }
};

const updateLadderStepSize = async (req, res) => {
  try {
    const tradingMode = req.current_trading_mode;
    const {
      lad_id,
      lad_step_size,
      lad_cash_needed,
      lad_num_of_steps_above,
      lad_num_of_steps_below,
      lad_default_buy_sell_quantity
    } = req.body;
    const { id } = req.params;

    const ladder = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        lad_user_id: id,
      },
    });

    const isInitialBuyExecuted = ladder?.lad_initial_buy_executed ? false : true;
    if (isInitialBuyExecuted) {
      throw new BadRequestError("Step size can not be changed, because initial buy order is not executed");
    }

    const orderDetails = await dd_orders.findAll({
      where: {
        order_user_id: id,
        order_ladder_id: lad_id,
        order_status: "OPEN",
        isDeletedOrders: false,
      },
      raw: true
    });

    for (const order of orderDetails) {
      if (order.order_follow_up == "MODIFY_TARGET") {
        throw new BadRequestError("step-size can not be changed right now, because modify target order is still open")
      }
      else if (order.order_follow_up == "ADD_CASH") {
        throw new BadRequestError("step-size can not be changed right now, because add-cash to ladder order is still open")
      }
      else if (order.order_follow_up == "WITHDRAW_CASH") {
        throw new BadRequestError("step-size can not be changed right now, because add-cash to ladder order is still open")
      }
    }

    const ladderObject = {
      lad_step_size: convertToCurrency(lad_step_size),
      lad_num_of_steps_above: lad_num_of_steps_above,
      lad_num_of_steps_below: lad_num_of_steps_below,
      lad_default_buy_sell_quantity: lad_default_buy_sell_quantity,
    };

    const stm = new Stm();
    const calculatedValues = stm.modifyStepSize(ladder, convertToCurrency(lad_step_size))
    const p = convertToCurrency(calculatedValues.newInitialBuyPrice);
    const newD = convertToUnits(calculatedValues.newOrderSize)
    const newNa = calculatedValues.newNumberOfStepsAbove;
    const newS = convertToCurrency(calculatedValues.newStepSize);
    const newT = convertToCurrency(ladder.lad_target_price);
    const fstb = calculatedValues.newFutureStockToBuy;
    const CN = calculatedValues.newCashNeeded;
    const k = convertToCurrency(newT) / convertToCurrency(p);
    const nb = calculatedValues.newNumberOfStepsBelow;

    const cashNeededForCurrentOrder = CN;
    ladderObject.lad_cash_needed = cashNeededForCurrentOrder;
    ladderObject.future_stock_to_buy = fstb;
    ladderObject.lad_default_buy_sell_quantity = newD;
    ladderObject.lad_step_size = newS;
    ladderObject.lad_num_of_steps_above = calculatedValues.newNumberOfStepsAbove;
    ladderObject.lad_num_of_steps_below = calculatedValues.newNumberOfStepsBelow;

    const previousCashNeeded = convertToCurrency(ladder.lad_cash_needed);
    const differenceInPrevAndCurrentCashNeededOfALadder = cashNeededForCurrentOrder - previousCashNeeded;
    const updateData = { account_cash_needed_for_active_ladders: differenceInPrevAndCurrentCashNeededOfALadder };
    await dd_user_account_details.increment(updateData, { where: { account_user_id: id, account_trading_mode: tradingMode, isAccountDetailsDeleted: false }, raw: true })

    const currentTime = new Date();

    const createLadderObject = {
      "lad_ticker_id": ladder.lad_ticker_id,
      "lad_user_id": ladder.lad_user_id,
      "lad_definition_id": ladder.lad_definition_id,
      "lad_position_id": ladder.lad_position_id,
      "lad_ticker": ladder.lad_ticker,
      "lad_name": ladder.lad_name,
      "lad_status": ladder.lad_status,
      "lad_ticker_id": ladder.lad_ticker_id,
      "lad_exchange": ladder.lad_exchange,
      "lad_trading_mode": ladder.lad_trading_mode,
      "lad_cash_allocated": ladder.lad_cash_allocated,
      "lad_cash_gain": ladder.lad_cash_gain,
      "lad_cash_assigned": ladder.lad_cash_assigned,
      "lad_cash_left": ladder.lad_cash_left,
      "lad_last_trade_price": ladder.lad_last_trade_price,
      "lad_last_trade_order_price": ladder.lad_last_trade_order_price,
      "lad_minimum_price": ladder.lad_minimum_price,
      "lad_extra_cash_generated": ladder.lad_extra_cash_generated,
      "lad_realized_profit": ladder.lad_realized_profit,
      "lad_initial_buy_quantity": convertToUnits(ladder.lad_current_quantity),
      "lad_default_buy_sell_quantity": convertToUnits(newD),
      "lad_target_price": convertToCurrency(ladder.lad_target_price),
      "lad_minimum_price": 0,
      "lad_num_of_steps_above": newNa,
      "lad_num_of_steps_below": nb,
      "lad_step_size": convertToCurrency(newS),
      "lad_cash_needed": convertToCurrency(CN),
      "lad_initial_buy_price": convertToCurrency(p),
      "target_price_multiplier": k,
      "lad_unsold_stock_cash_gain": ladder.lad_unsold_stock_cash_gain,
      "lad_current_quantity": convertToUnits(ladder.lad_current_quantity),
      "lad_initial_buy_executed": ladder.lad_initial_buy_executed,
      "time_to_recover_investment_in_years": ladder.time_to_recover_investment_in_years,
      "time_to_recover_losses_in_days": ladder.time_to_recover_losses_in_days,
      "no_of_trades_per_month": ladder.no_of_trades_per_month,
      "amount_already_recovered": ladder.amount_already_recovered,
      "lad_executed_orders": ladder.lad_executed_orders,
      "lad_open_orders": ladder.lad_open_orders,
      "lad_recent_trade_id": ladder.lad_recent_trade_id,
      "lad_reinvest_extra_cash": ladder.lad_reinvest_extra_cash,
      "continue_trading_after_hitting_target_price": ladder.continue_trading_after_hitting_target_price,
      "lad_recent_order_id": ladder.lad_recent_order_id,
      "no_of_orders": ladder.no_of_orders,
      "recent_run": ladder.recent_run,
      "lad_initial_order_executed_time": ladder.lad_initial_order_executed_time,
      "total_tax_cost": ladder.total_tax_cost || 0,
      "estimated_brokerage_cost": ladder.estimated_brokerage_cost || 0.0,
      "actual_brokerage_cost": ladder.actual_brokerage_cost || 0.0,
      "estimated_extra_cash_per_month": ladder.estimated_extra_cash_per_month || 0.0,
      "future_stock_to_buy": convertToCurrency(fstb),
      "lad_activate_time": currentTime
    }

    const newLadderDetails = await dd_ladders_implementation.create(createLadderObject);

    // modify old lad_current_status modified and inactive that ladder
    await dd_ladders_implementation.update(
      {
        lad_current_status: "MODIFIED",
        lad_status: "INACTIVE",
        lad_inactivate_time: currentTime,
        lad_deleted: true
      },
      { where: { lad_id: ladder.lad_id } }
    );

    await dd_trades.update(
      { trade_ladder_id: newLadderDetails.lad_id },
      {
        where: {
          trade_ladder_id: ladder.lad_id,
          trade_status: "UNSETTLED"
        },
        raw: true
      }
    );

    // const ladderUpdate = await modifyLadder(lad_id, id, ladderObject);

    if (newLadderDetails) {
      const previousOrders = await dd_orders.findAll({
        where: {
          order_user_id: id,
          order_ladder_id: lad_id,
          order_status: "OPEN",
          isDeletedOrders: false
        },
        raw: true
      });

      if (tradingMode == "REAL") {
        await Promise.all(
          previousOrders.map(async (orderToCancel) => {
            if (orderToCancel.broker_gtt_id) {
              await cancelGTTRealOrder(orderToCancel);
            } else {
              await cancelRealOrder(orderToCancel);
            }
          })
        );
      } else {
        for (let order of previousOrders) {
          await cancelSimulatedOrder(order.order_id, res);
        }
      }

      const ladderDetails = await dd_ladders_implementation.findByPk(
        newLadderDetails.lad_id,
        { raw: true }
      );

      const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
        newLadderDetails.lad_id
      );
      const ladderStepSize = await fetchLadderStepSize(newLadderDetails.lad_id);

      const lastExecutedOrder = await dd_orders.findOne({
        where: {
          order_ladder_id: ladderDetails.lad_id,
          order_status: "CLOSED",
          isDeletedOrders: false
        },
        raw: true,
        order: [["createdAt", "DESC"]]
      });

      const orderBaseData = {
        order_ladder_name: ladderDetails.lad_name,
        order_status: "OPEN",
        order_user_id: id,
        order_position_id: ladderDetails.lad_position_id,
        order_ladder_id: ladderDetails.lad_id,
        order_automated: 1,
        order_trading_mode: ladderDetails.lad_trading_mode,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: ladderDetails.lad_exchange,
        order_ticker_id: ladderDetails.lad_ticker_id,
        order_stock_name: ladderDetails.lad_ticker,
        previous_ladder_order_id: lastExecutedOrder?.previous_ladder_order_id ? lastExecutedOrder?.previous_ladder_order_id : null,
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0
      };

      const sellOrderData = {
        ...orderBaseData,
        order_type: "SELL",
        order_units: -newD,
        order_open_price:
          convertToCurrency(p) + convertToCurrency(ladderStepSize),
      };
      const buyOrderData = {
        ...orderBaseData,
        order_type: "BUY",
        order_units: newD,
        order_open_price:
          convertToCurrency(p) - convertToCurrency(ladderStepSize),
      };

      const previousTradeId = await findPreviousTradeId(
        newLadderDetails.lad_id,
        id,
        res
      );
      if (tradingMode == "REAL") {
        const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
          cashHoldingOrder(
            convertToCurrency(newLadderDetails.lad_cash_needed),
            convertToCurrency(newLadderDetails.lad_initial_buy_price)
          );
        const buyHoldingOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: newLadderDetails.lad_name,
          order_user_id: id,
          order_position_id: orderBaseData.order_position_id,
          order_ladder_id: orderBaseData.order_ladder_id,
          order_automated: 1,
          order_open_price: actualLowerBuyOrderPrice,
          order_trading_mode: orderBaseData.order_trading_mode,
          order_units: unitsToBuyAtLowerPrice,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: orderBaseData.order_exchange,
          order_ticker_id: orderBaseData.order_ticker_id,
          order_stock_name: orderBaseData.order_stock_name,
          previous_ladder_order_id: null,
          order_follow_up: "Cash_holding_order",
          cumulative_executed_orders: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0
        };

        await createRealCashHoldingOrder(buyHoldingOrderObject);

        const sellOrderPlaced = await createRealTradingOrder(sellOrderData);
        await createSellOrderTradeRelation(
          sellOrderPlaced,
          ladderDetails,
          previousTradeId,
          res
        );
        const buyOrderPlaced = await createRealTradingOrder(buyOrderData);
        await createBuyOrderTradeRelation(
          buyOrderPlaced,
          ladderDetails,
          previousTradeId,
          res
        );
        if (buyOrderPlaced?.status) {
          let type = `Open Order`;
          let jsonData = {};
          jsonData.sell_entry = convertToCurrency(
            sellOrderPlaced.createOrderList[0].order_open_price
          );
          jsonData.sellQuantity = convertToUnits(
            sellOrderPlaced.createOrderList[0].order_units
          );
          await create_user_activity(
            `${sellOrderPlaced.createOrderList[0].order_stock_name} (${sellOrderPlaced.createOrderList[0].order_exchange}) Sell Order Created. ${sellOrderPlaced.createOrderList[0].order_id}`,
            sellOrderPlaced.createOrderList[0].order_user_id,
            sellOrderPlaced.createOrderList[0].order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );
          type = `Open Order`;
          jsonData = {};
          jsonData.buy_entry = convertToCurrency(
            buyOrderPlaced.createOrderList[0].order_open_price
          );
          jsonData.buyQuantity = convertToUnits(
            buyOrderPlaced.createOrderList[0].order_units
          );
          await create_user_activity(
            `${buyOrderPlaced.createOrderList[0].order_stock_name} (${buyOrderPlaced.createOrderList[0].order_exchange}) Buy Order Created. ${buyOrderPlaced.createOrderList[0].order_id}`,
            buyOrderPlaced.createOrderList[0].order_user_id,
            buyOrderPlaced.createOrderList[0].order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          await create_user_activity(
            `Ladder ${ladderDetails.lad_id} step size updated to ${ladderStepSize}.`,
            id,
            ladderDetails.lad_position_id,
            {},
            "Ladder Update",
            5,
            null,
            res
          );
          await successResponse(res, 201, "Ladder successfully updated");
        }
      } else {
        const sellOrderDetails = await createOrder(
          sellOrderData,
          ladderDetails.lad_trading_mode
        );
        await createSellOrderTradeRelation(
          sellOrderDetails,
          ladderDetails,
          previousTradeId,
          res
        );
        let type = `Open Order`;
        let jsonData = {};
        jsonData.sell_entry = convertToCurrency(
          sellOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(sellOrderData.order_units);
        await create_user_activity(
          `${sellOrderData.order_stock_name} (${sellOrderData.order_exchange}) Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
          sellOrderData.order_user_id,
          sellOrderData.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        const buyorderDetails = await createOrder(
          buyOrderData,
          ladderDetails.lad_trading_mode
        );
        await createBuyOrderTradeRelation(
          buyorderDetails,
          ladderDetails,
          previousTradeId,
          res
        );
        type = `Open Order`;
        jsonData = {};
        jsonData.buy_entry = convertToCurrency(
          buyorderDetails.createOrderList[0].order_open_price
        );
        jsonData.buyQuantity = convertToUnits(buyOrderData.order_units);
        await create_user_activity(
          `${buyOrderData.order_stock_name} (${buyOrderData.order_exchange}) Buy Order Created. ${buyorderDetails.createOrderList[0].order_id}`,
          buyOrderData.order_user_id,
          buyOrderData.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        await create_user_activity(
          `Ladder ${ladderDetails.lad_id} step size updated to ${ladderStepSize}.`,
          id,
          ladderDetails.lad_position_id,
          {},
          "Ladder Update",
          5,
          null,
          res
        );

        await successResponse(res, 201, "Ladder successfully updated");
      }
    } else {
      return errorResponse(
        res,
        new BadRequestError("Failed to modified ladder", 400, ""),
        req.url
      );
    }
  } catch (error) {
    const userId = req.params.id;
    await create_user_activity(
      "Error from updateLadderStepSize function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(res, error, req.url);
  }
};

const updateLadderTargetPrice = async (req, res) => {
  try {
    let {
      lad_id,
      lad_target_price,
      lad_step_size,
      lad_default_buy_sell_quantity,
      lad_cash_needed,
      stock_to_be_bought,
      lad_num_of_steps_above,
      lad_num_of_steps_below
    } = req.body;
    const { userId } = req;
    const id = userId;

    const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, {
      raw: true
    });

    const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
    if (isInitialBuyExecuted) {
      throw new BadRequestError("Target price can not be changed, because initial buy order is not executed");
    }

    const tradingMode = ladderDetails.lad_trading_mode;

    if (ladderDetails.lad_current_status == "MODIFIED") {
      throw new BadRequestError("Can not place order of modified ladder, your order is already placed")
    }

    const orderDetails = await dd_orders.findAll({
      where: {
        order_user_id: id,
        order_ladder_id: lad_id,
        order_status: "OPEN",
        isDeletedOrders: false
      },
      raw: true
    });

    for (const order of orderDetails) {
      if (order.order_follow_up == "MODIFY_TARGET") {
        throw new BadRequestError("Order already placed for modify-target of ladder")
      }
      else if (order.order_follow_up == "ADD_CASH") {
        throw new BadRequestError("target price can not be changed right now, because add-cash to ladder order is still open")
      }
      else if (order.order_follow_up == "WITHDRAW_CASH") {
        throw new BadRequestError("target price can not be changed right now, because add-cash to ladder order is still open")
      }
    }

    if (stock_to_be_bought == 0) {
      throw new BadRequestError(
        "Stock to be bought must not be 0, please adjust your target price properly."
      );
    }

    let currentPrice = null;
    if (ladderDetails.lad_trading_mode == "REAL") {
      const user = { broker: "AngelOne", userId: ladderDetails.lad_user_id };
      const traTradingService = await TradingService.create(user);
      const ltp_data = await traTradingService.getLatestPrice(
        ladderDetails.lad_ticker_id
      );
      currentPrice = convertToCurrency(ltp_data.ltp);
    }
    else {
      const tickerData = { tickerId: ladderDetails.lad_ticker_id }
      currentPrice = await getCurrentPriceBasedOnTradingMode(ladderDetails.lad_trading_mode, tickerData, ladderDetails.lad_user_id);
    }


    currentPrice = convertToCurrency(currentPrice);
    const currentTime = new Date();
    const stm = new Stm();
    const calculatedModifiedTargetValues = stm.calculateModifyTargetLadderValues(lad_target_price, currentPrice, ladderDetails)

    const createLadderObject = {
      "lad_ticker_id": ladderDetails.lad_ticker_id,
      "lad_user_id": ladderDetails.lad_user_id,
      "lad_definition_id": ladderDetails.lad_definition_id,
      "lad_position_id": ladderDetails.lad_position_id,
      "lad_ticker": ladderDetails.lad_ticker,
      "lad_name": ladderDetails.lad_name,
      "lad_status": ladderDetails.lad_status,
      "lad_ticker_id": ladderDetails.lad_ticker_id,
      "lad_exchange": ladderDetails.lad_exchange,
      "lad_trading_mode": ladderDetails.lad_trading_mode,
      "lad_cash_allocated": convertToCurrency(ladderDetails.lad_cash_allocated),
      "lad_cash_gain": ladderDetails.lad_cash_gain,
      "lad_cash_assigned": convertToCurrency(ladderDetails.lad_cash_assigned),
      "lad_cash_left": ladderDetails.lad_cash_left,
      "lad_last_trade_price": ladderDetails.lad_last_trade_price,
      "lad_last_trade_order_price": ladderDetails.lad_last_trade_order_price,
      "lad_minimum_price": ladderDetails.lad_minimum_price,
      "lad_extra_cash_generated": ladderDetails.lad_extra_cash_generated,
      "lad_realized_profit": ladderDetails.lad_realized_profit,
      "lad_initial_buy_quantity": convertToUnits(ladderDetails.lad_initial_buy_quantity),
      "lad_default_buy_sell_quantity": convertToUnits(ladderDetails.lad_default_buy_sell_quantity),
      "lad_target_price": convertToCurrency(ladderDetails.lad_target_price),
      "lad_minimum_price": 0,
      "lad_num_of_steps_above": convertToCurrency(ladderDetails.lad_num_of_steps_above),
      "lad_num_of_steps_below": convertToCurrency(ladderDetails.lad_num_of_steps_below),
      "lad_step_size": convertToCurrency(ladderDetails.lad_step_size),
      "lad_cash_needed": convertToCurrency(ladderDetails.lad_cash_needed),
      "lad_initial_buy_price": convertToCurrency(currentPrice),
      "target_price_multiplier": convertToCurrency(ladderDetails.target_price_multiplier),
      "lad_unsold_stock_cash_gain": ladderDetails.lad_unsold_stock_cash_gain,
      "lad_current_quantity": convertToUnits(ladderDetails.lad_current_quantity),
      "lad_initial_buy_executed": ladderDetails.lad_initial_buy_executed,
      "time_to_recover_investment_in_years": ladderDetails.time_to_recover_investment_in_years,
      "time_to_recover_losses_in_days": ladderDetails.time_to_recover_losses_in_days,
      "no_of_trades_per_month": ladderDetails.no_of_trades_per_month,
      "amount_already_recovered": ladderDetails.amount_already_recovered,
      "lad_executed_orders": ladderDetails.lad_executed_orders,
      "lad_open_orders": ladderDetails.lad_open_orders,
      "lad_recent_trade_id": ladderDetails.lad_recent_trade_id,
      "lad_reinvest_extra_cash": ladderDetails.lad_reinvest_extra_cash,
      "continue_trading_after_hitting_target_price": ladderDetails.continue_trading_after_hitting_target_price,
      "lad_recent_order_id": ladderDetails.lad_recent_order_id,
      "no_of_orders": ladderDetails.no_of_orders,
      "recent_run": ladderDetails.recent_run,
      "lad_initial_order_executed_time": currentTime,
      "total_tax_cost": ladderDetails.total_tax_cost,
      "estimated_brokerage_cost": ladderDetails.estimated_brokerage_cost || 0.0,
      "actual_brokerage_cost": ladderDetails.actual_brokerage_cost || 0.0,
      "estimated_extra_cash_per_month": ladderDetails.estimated_extra_cash_per_month || 0.0,
      "future_stock_to_buy": convertToCurrency(ladderDetails.future_stock_to_buy),
      "lad_activate_time": currentTime
    }

    const newLadderDetails = await dd_ladders_implementation.create(createLadderObject);
    const modifyTargetKey = `modifyTarget-${newLadderDetails.lad_id}`;
    await setModifyTargetValue(modifyTargetKey, convertToCurrency(lad_target_price));

    await dd_ladders_implementation.update(
      {
        lad_current_status: "MODIFIED",
        lad_status: "INACTIVE",
        lad_inactivate_time: currentTime,
        lad_deleted: true
      },
      { where: { lad_id: ladderDetails.lad_id } }
    );

    await dd_trades.update(
      { trade_ladder_id: newLadderDetails.lad_id },
      {
        where: {
          trade_ladder_id: ladderDetails.lad_id,
          trade_status: "UNSETTLED"
        },
        raw: true
      }
    );

    const previousOrders = await dd_orders.findAll({
      where: {
        order_ladder_id: lad_id,
        order_status: "OPEN",
        isDeletedOrders: false
      },
      raw: true
    });

    await create_user_activity(
      `Going to cancel all OPEN order after updating target price of ladder: ${ladderDetails.lad_id}.`,
      id,
      ladderDetails.lad_id,
      {},
      "Calculate Details",
      3,
      null,
      res
    );

    if (tradingMode == "REAL") {
      await Promise.all(
        previousOrders.map(async (orderToCancel) => {
          if (orderToCancel.broker_gtt_id) {
            await cancelGTTRealOrder(orderToCancel);
          } else {
            await cancelRealOrder(orderToCancel);
          }
        })
      );
    } else {
      for (let order of previousOrders) {
        await cancelSimulatedOrder(order.order_id, res);
      }
    }

    if (stock_to_be_bought > 0) {
      const lastExecutedOrder = await dd_orders.findOne({
        where: {
          order_ladder_id: ladderDetails.lad_id,
          order_status: "CLOSED",
          isDeletedOrders: false
        },
        raw: true,
        order: [["createdAt", "DESC"]]
      });

      const buyOrderObject = {
        order_type: "BUY",
        order_status: "OPEN",
        order_user_id: id,
        order_position_id: newLadderDetails.lad_position_id,
        order_automated: true,
        order_open_price: currentPrice,
        order_trading_mode: newLadderDetails.lad_trading_mode,
        order_units: convertToUnits(calculatedModifiedTargetValues.newX),
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: newLadderDetails.lad_exchange,
        order_ticker_id: newLadderDetails.lad_ticker_id,
        order_stock_name: newLadderDetails.lad_ticker,
        order_ladder_id: newLadderDetails.lad_id,
        order_follow_up: "MODIFY_TARGET",
        previous_ladder_order_id:
          lastExecutedOrder?.previous_ladder_order_id || null,
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0
      };
      const previousTradeId = await findPreviousTradeId(
        newLadderDetails.lad_id,
        id,
        res
      );

      let buyOrderDetails;
      if (tradingMode === "REAL") {
        const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
          cashHoldingOrder(
            convertToCurrency(newLadderDetails.lad_cash_needed),
            convertToCurrency(newLadderDetails.lad_initial_buy_price)
          );
        const buyHoldingOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: newLadderDetails.lad_name,
          order_user_id: id,
          order_position_id: buyOrderObject.order_position_id,
          order_ladder_id: buyOrderObject.order_ladder_id,
          order_automated: 1,
          order_open_price: actualLowerBuyOrderPrice,
          order_trading_mode: buyOrderObject.order_trading_mode,
          order_units: unitsToBuyAtLowerPrice,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: buyOrderObject.order_exchange,
          order_ticker_id: buyOrderObject.order_ticker_id,
          order_stock_name: buyOrderObject.order_stock_name,
          previous_ladder_order_id: null,
          order_follow_up: "Cash_holding_order",
          cumulative_executed_orders: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0
        };

        await createRealCashHoldingOrder(buyHoldingOrderObject);

        buyOrderDetails = await createRealTradingOrder(buyOrderObject);
        await createBuyOrderTradeRelation(
          buyOrderDetails,
          newLadderDetails,
          previousTradeId,
          res
        );

        let jsonData = {};
        let type = `Open Order`;
        jsonData.sell_entry = convertToCurrency(
          buyOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(buyOrderObject.order_units);
        await create_user_activity(
          `${buyOrderObject.order_stock_name} Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
          buyOrderObject.order_user_id,
          buyOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
        return successResponse(res, 201, "Ladder successfully updated");
      } else {
        buyOrderDetails = await createOrder(
          buyOrderObject,
          tradingMode,
          newLadderDetails.lad_trading_mode == "SIMULATION-PAPER" ? false : true
        );
        await createBuyOrderTradeRelation(
          buyOrderDetails,
          newLadderDetails,
          previousTradeId,
          res
        );

        let jsonData = {};
        let type = `Open Order`;
        jsonData.sell_entry = convertToCurrency(
          buyOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(buyOrderObject.order_units);
        await create_user_activity(
          `${buyOrderObject.order_stock_name} Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
          buyOrderObject.order_user_id,
          buyOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
      }

      const order = {
        id: buyOrderDetails.createOrderList[0].order_id,
        units: buyOrderObject.order_units,
        price: buyOrderDetails.createOrderList[0].order_open_price,
        productType: "LIMIT",
        orderType: buyOrderObject.order_type,
        tickerId: buyOrderObject.order_ticker_id,
        userId: buyOrderObject.order_user_id,
        tradingMode: newLadderDetails.lad_trading_mode
      };

      const brokerOrderDetails = await simulatedBroker(order);

      if (
        brokerOrderDetails.status == "Executed" && newLadderDetails.lad_trading_mode == "SIMULATION-PAPER"
      ) {
        await handleExecutionOfModifyTargetOrder(buyOrderDetails.createOrderList[0], newLadderDetails, brokerOrderDetails, order, res)
      }

    } else if (stock_to_be_bought < 0) {
      const lastExecutedOrder = await dd_orders.findOne({
        where: {
          order_ladder_id: ladderDetails.lad_id,
          order_status: "CLOSED",
          isDeletedOrders: false,
        },
        raw: true,
        order: [["createdAt", "DESC"]],
      });

      const sellOrderObject = {
        order_type: "SELL",
        order_status: "OPEN",
        order_user_id: id,
        order_position_id: newLadderDetails.lad_position_id,
        order_automated: true,
        order_open_price: currentPrice,
        order_trading_mode: newLadderDetails.lad_trading_mode,
        order_units: convertToUnits(calculatedModifiedTargetValues.newX),
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: newLadderDetails.lad_exchange,
        order_ticker_id: newLadderDetails.lad_ticker_id,
        order_stock_name: newLadderDetails.lad_ticker,
        order_ladder_id: newLadderDetails.lad_id,
        order_follow_up: "MODIFY_TARGET",
        previous_ladder_order_id:
          lastExecutedOrder?.previous_ladder_order_id || null,
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0
      };

      const previousTradeId = await findPreviousTradeId(
        newLadderDetails.lad_id,
        id,
        res
      );

      let sellOrderDetails;
      if (newLadderDetails.lad_trading_mode === "REAL") {
        const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
          cashHoldingOrder(
            convertToCurrency(newLadderDetails.lad_cash_needed),
            convertToCurrency(newLadderDetails.lad_initial_buy_price)
          );
        const buyHoldingOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: newLadderDetails.lad_name,
          order_user_id: id,
          order_position_id: sellOrderObject.order_position_id,
          order_ladder_id: sellOrderObject.order_ladder_id,
          order_automated: 1,
          order_open_price: actualLowerBuyOrderPrice,
          order_trading_mode: sellOrderObject.order_trading_mode,
          order_units: unitsToBuyAtLowerPrice,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: sellOrderObject.order_exchange,
          order_ticker_id: sellOrderObject.order_ticker_id,
          order_stock_name: sellOrderObject.order_stock_name,
          previous_ladder_order_id: null,
          order_follow_up: "Cash_holding_order",
          cumulative_executed_orders: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0
        };

        await createRealCashHoldingOrder(buyHoldingOrderObject);
        sellOrderDetails = await createRealTradingOrder(sellOrderObject);
        await createSellOrderTradeRelation(
          sellOrderDetails,
          newLadderDetails,
          previousTradeId,
          res
        );

        let jsonData = {};
        let type = `Open Order`;
        jsonData.sell_entry = convertToCurrency(
          sellOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);
        await create_user_activity(
          `${sellOrderObject.order_stock_name} Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
          sellOrderObject.order_user_id,
          sellOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
        return successResponse(res, 201, "Ladder successfully updated");
      } else {
        sellOrderDetails = await createOrder(
          sellOrderObject,
          newLadderDetails.lad_trading_mode,
          newLadderDetails.lad_trading_mode == "SIMULATION-PAPER" ? false : true
        );
        await createSellOrderTradeRelation(
          sellOrderDetails,
          newLadderDetails,
          previousTradeId,
          res
        );

        let type = `Open Order`;
        let jsonData = {};
        jsonData.sell_entry = convertToCurrency(
          sellOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);
        await create_user_activity(
          `${sellOrderObject.order_stock_name} (${sellOrderObject.order_exchange}) Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
          sellOrderObject.order_user_id,
          sellOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
      }

      const order = {
        id: sellOrderDetails.createOrderList[0].order_id,
        units: sellOrderObject.order_units,
        price: sellOrderDetails.createOrderList[0].order_open_price,
        productType: "LIMIT",
        orderType: sellOrderObject.order_type,
        tickerId: sellOrderObject.order_ticker_id,
        userId: sellOrderObject.order_user_id,
        tradingMode: newLadderDetails.lad_trading_mode
      };

      const brokerOrderDetails = await simulatedBroker(order);

      if (
        brokerOrderDetails.status == "Executed" && newLadderDetails.lad_trading_mode == "SIMULATION-PAPER"
      ) {
        await handleExecutionOfModifyTargetOrder(sellOrderDetails.createOrderList[0], newLadderDetails, brokerOrderDetails, order, res)
      }
    }

    let type = "Ladder Update";
    let jsonData = {};
    jsonData.new_target_price = convertToCurrency(lad_target_price);
    jsonData.initial_purchase_price = convertToCurrency(ladderDetails.lad_initial_buy_price);
    await create_user_activity(
      `${ladderDetails.lad_ticker} ${ladderDetails.lad_name} Target Price Updated`,
      id,
      lad_id,
      jsonData,
      type,
      5,
      null,
      res
    );

    await successResponse(res, 201, "Modify target process started");
  } catch (error) {
    const userId = req.params.id;
    await create_user_activity(
      "Error from updateLadderTargetPrice function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(res, error, req.url);
  }
};

const moveFundsToLadder = async (req, res) => {
  try {
    const {
      to_lad_id,
      from_lad_id,
      total_quantity,
      sell_units,
      new_cash_needed,
      new_order_size,
      new_step_size,
      new_number_of_steps_above,
      new_number_of_steps_below
    } = req.body;
    const { userId } = req;
    const id = userId;

    if (!id) {
      throw new BadRequestError("userId is required.");
    }

    const toLadderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: to_lad_id,
        lad_user_id: id
      }
    });

    const fromLadderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: from_lad_id,
        lad_user_id: id
      }
    });

    const isInitialBuyExecutedOfLadder1 = toLadderDetails?.lad_initial_buy_executed ? false : true;
    const isInitialBuyExecutedOfLadder2 = fromLadderDetails?.lad_initial_buy_executed ? false : true;
    if (isInitialBuyExecutedOfLadder1 && isInitialBuyExecutedOfLadder2) {
      throw new BadRequestError("Move funds to ladder can not be possible, because initial buy order of one of the ladder is not executed");
    }

    if (toLadderDetails && fromLadderDetails) {
      const stm = new Stm();
      const calculatedValues = stm.moveFundsToLadder(fromLadderDetails, toLadderDetails);

      const t = convertToCurrency(toLadderDetails.lad_target_price);
      const Q = convertToUnits(calculatedValues.newCurrentQuantity);
      const p = convertToCurrency(calculatedValues.newInitialBuyPrice);
      const d = convertToUnits(calculatedValues.newOrderSize);

      const Na = convertToCurrency(calculatedValues.newNumberOfStepsAbove);
      const s = convertToCurrency(calculatedValues.newStepSize);
      const Nb = convertToCurrency(calculatedValues.newNumberOfStepsBelow);
      const fstb = convertToCurrency(calculatedValues.newFutureStockToBuy);
      const cn =convertToCurrency(calculatedValues.newCashNeeded);

      const newCashAllocated = convertToCurrency(toLadderDetails.lad_cash_allocated) + convertToCurrency(fromLadderDetails.lad_cash_allocated);

      const newCashAssigned = convertToCurrency(toLadderDetails.lad_cash_assigned) + convertToCurrency(fromLadderDetails.lad_cash_assigned);
      const newCashLeft = convertToCurrency(toLadderDetails.lad_cash_left) + convertToCurrency(fromLadderDetails.lad_cash_left);
      const newCashGain = convertToCurrency(toLadderDetails.lad_cash_gain) + convertToCurrency(fromLadderDetails.lad_cash_gain);
      const newUnsoldCashGain = convertToCurrency(toLadderDetails.lad_unsold_stock_cash_gain) + convertToCurrency(fromLadderDetails.lad_unsold_stock_cash_gain);
      const qNew = Q;

      const currentTime = new Date();

      const createLadderObject = {
        "lad_ticker_id": toLadderDetails.lad_ticker_id,
        "lad_user_id": toLadderDetails.lad_user_id,
        "lad_definition_id": toLadderDetails.lad_definition_id,
        "lad_position_id": toLadderDetails.lad_position_id,
        "lad_ticker": toLadderDetails.lad_ticker,
        "lad_name": toLadderDetails.lad_name,
        "lad_status": toLadderDetails.lad_status,
        "lad_ticker_id": toLadderDetails.lad_ticker_id,
        "lad_exchange": toLadderDetails.lad_exchange,
        "lad_trading_mode": toLadderDetails.lad_trading_mode,
        "lad_cash_allocated": newCashAllocated,
        "lad_cash_gain": newCashGain,
        "lad_cash_assigned": newCashAssigned,
        "lad_cash_left": newCashLeft,
        "lad_last_trade_price": toLadderDetails.lad_last_trade_price,
        "lad_last_trade_order_price": toLadderDetails.lad_last_trade_order_price,
        "lad_minimum_price": toLadderDetails.lad_minimum_price,
        "lad_extra_cash_generated": toLadderDetails.lad_extra_cash_generated,
        "lad_realized_profit": toLadderDetails.lad_realized_profit,
        "lad_initial_buy_quantity": convertToUnits(qNew),
        "lad_default_buy_sell_quantity": convertToUnits(d),
        "lad_target_price": convertToCurrency(t),
        "lad_minimum_price": 0,
        "lad_num_of_steps_above": convertToCurrency(Na),
        "lad_num_of_steps_below": Nb,
        "lad_step_size": convertToCurrency(s),
        "lad_cash_needed": convertToCurrency(cn),
        "lad_initial_buy_price": convertToCurrency(p),
        "target_price_multiplier": toLadderDetails.target_price_multiplier,
        "lad_unsold_stock_cash_gain": newUnsoldCashGain,
        "lad_current_quantity": convertToUnits(qNew),
        "lad_initial_buy_executed": toLadderDetails.lad_initial_buy_executed,
        "time_to_recover_investment_in_years": toLadderDetails.time_to_recover_investment_in_years,
        "time_to_recover_losses_in_days": toLadderDetails.time_to_recover_losses_in_days,
        "no_of_trades_per_month": toLadderDetails.no_of_trades_per_month,
        "amount_already_recovered": toLadderDetails.amount_already_recovered,
        "lad_executed_orders": toLadderDetails.lad_executed_orders,
        "lad_open_orders": toLadderDetails.lad_open_orders,
        "lad_recent_trade_id": toLadderDetails.lad_recent_trade_id,
        "lad_reinvest_extra_cash": toLadderDetails.lad_reinvest_extra_cash,
        "continue_trading_after_hitting_target_price": toLadderDetails.continue_trading_after_hitting_target_price,
        "lad_recent_order_id": toLadderDetails.lad_recent_order_id,
        "no_of_orders": toLadderDetails.no_of_orders,
        "recent_run": toLadderDetails.recent_run,
        "lad_initial_order_executed_time": toLadderDetails.lad_initial_order_executed_time,
        "total_tax_cost": toLadderDetails.total_tax_cost,
        "estimated_brokerage_cost": toLadderDetails.estimated_brokerage_cost || 0.0,
        "actual_brokerage_cost": toLadderDetails.actual_brokerage_cost || 0.0,
        "estimated_extra_cash_per_month": toLadderDetails.estimated_extra_cash_per_month || 0.0,
        "future_stock_to_buy": convertToCurrency(fstb),
        "lad_activate_time": currentTime
      }

      const newLadderDetails =
        await dd_ladders_implementation.create(createLadderObject);

      await dd_ladders_implementation.update(
        {
          lad_current_status: "MODIFIED",
          lad_status: "INACTIVE",
          lad_inactivate_time: currentTime,
          lad_deleted: true
        },
        { where: { lad_id: toLadderDetails.lad_id } }
      );

      await dd_trades.update(
        { trade_ladder_id: newLadderDetails.lad_id },
        {
          where: {
            trade_ladder_id: toLadderDetails.lad_id,
            trade_status: "UNSETTLED"
          },
          raw: true
        }
      );

      await dd_ladders_implementation.update(
        {
          lad_status: "INACTIVE",
          lad_deleted: 1,
          lad_inactivate_time: currentTime,
          lad_delete_time: currentTime
        },
        { where: { lad_id: from_lad_id } }
      );

      if (newLadderDetails) {
        let type = `Funds Move from Ladder`;
        let jsonData = {};

        jsonData.ladder_01 = newLadderDetails.lad_name;
        jsonData.ladder_02 = fromLadderDetails.lad_name;
        await create_user_activity(
          `Funds moved from ladder ${fromLadderDetails.lad_name} to ${newLadderDetails.lad_name}`,
          id,
          newLadderDetails.lad_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        const fromTradeDetails = await dd_trades.findAll({
          where: {
            trade_ladder_id: from_lad_id,
            trade_status: "UNSETTLED"
          }
        });

        await Promise.all(
          fromTradeDetails.map(async (trade, index) => {
            await dd_trades.update(
              {
                trade_ladder_id: newLadderDetails.lad_id,
                trade_ladder_name: toLadderDetails.lad_name
              },
              {
                where: {
                  trade_ladder_id: from_lad_id,
                  trade_status: "UNSETTLED"
                },
                raw: true
              }
            );
          })
        );

        const toTradeDetails = await dd_trades.findAll({
          where: {
            trade_ladder_id: newLadderDetails.lad_id,
            trade_status: "UNSETTLED"
          }
        });

        async function updateTradDetails(currId, tradeId) {
          await dd_trades.update(
            { trade_previous_trade_id: currId },
            {
              where: {
                trade_ladder_id: newLadderDetails.lad_id,
                trade_id: tradeId,
                trade_status: "UNSETTLED"
              },
              raw: true
            }
          );
        }

        let currTradeId = null;
        for (let index = 0; index < toTradeDetails.length; index++) {
          await updateTradDetails(
            currTradeId,
            toTradeDetails[index].trade_id
          );
          currTradeId = toTradeDetails[index].trade_id;
          if (index === toTradeDetails.length - 1) {
            const tradeId = toTradeDetails[index].trade_id;
            toLadderDetails.lad_recent_trade_id = tradeId;
            await toLadderDetails.save();
          }
        }

        currTradeId = null;
        for (const tradeDetail of toTradeDetails.reverse()) {
          const currId = currTradeId;
          await dd_trades.update(
            { next_trade_id: currId },
            {
              where: {
                trade_id: tradeDetail.trade_id,
                trade_ladder_id: newLadderDetails.lad_id,
                trade_status: "UNSETTLED",
              },
              raw: true,
            }
          );
          currTradeId = tradeDetail.trade_id;
        }

        const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
          newLadderDetails.lad_id
        );

        await create_user_activity(
          `Fetching defaultBuySellQuantity of ladder ${newLadderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
          id,
          to_lad_id,
          {},
          "Fetch Details",
          3,
          null,
          res
        );

        const ladderStepSize = await fetchLadderStepSize(newLadderDetails.lad_id);

        await create_user_activity(
          `Fetching step size of ladder ${newLadderDetails.lad_id} : ${ladderStepSize}`,
          id,
          to_lad_id,
          {},
          "Fetch Details",
          3,
          null,
          res
        );

        const sellPrice =
          convertToCurrency(ladderStepSize) + convertToCurrency(p);
        const sellQty = -convertToUnits(ladderDefaultBuySellQty);
        const buyPrice =
          convertToCurrency(p) - convertToCurrency(ladderStepSize);
        const buyQty = convertToUnits(ladderDefaultBuySellQty);

        await create_user_activity(
          `Validating new limit order: \nBuy Price: ${buyPrice} and Buy Quantity: ${buyQty}, \nSell Price: ${sellPrice} and Sell Quantity: ${sellQty}`,
          id,
          newLadderDetails.lad_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const previousOrders = await dd_orders.findAll({
          where: {
            order_user_id: id,
            order_status: "OPEN",
            isDeletedOrders: false,
            [Op.or]: [
              { order_ladder_id: to_lad_id },
              { order_ladder_id: from_lad_id }
            ]
          },
          raw: true
        });

        if (toLadderDetails.lad_trading_mode == "REAL") {
          await Promise.all(
            previousOrders.map(async (orderToCancel) => {
              if (orderToCancel.broker_gtt_id) {
                await cancelGTTRealOrder(orderToCancel);
              } else {
                await cancelRealOrder(orderToCancel);
              }
            })
          );
        } else {
          for (const order of previousOrders) {
            await cancelSimulatedOrder(order.order_id, res);
          }
        }

        const lastExecutedOrder = await dd_orders.findOne({
          attributes: ["order_id", "cumulative_executed_orders"],
          where: {
            order_ladder_id: toLadderDetails.lad_id,
            order_status: "CLOSED",
            isDeletedOrders: false
          },
          raw: true,
          order: [["createdAt", "DESC"]]
        });

        const sellOrderObject = {
          order_type: "SELL",
          order_status: "OPEN",
          order_ladder_name: newLadderDetails.lad_name,
          order_user_id: id,
          order_position_id: newLadderDetails.lad_position_id,
          order_ladder_id: newLadderDetails.lad_id,
          order_automated: 1,
          order_open_price: sellPrice,
          order_trading_mode: newLadderDetails.lad_trading_mode,
          order_units: sellQty,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: newLadderDetails.lad_exchange,
          order_ticker_id: newLadderDetails.lad_ticker_id,
          order_stock_name: newLadderDetails.lad_ticker,
          previous_ladder_order_id: newLadderDetails.lad_recent_order_id,
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
          order_lad_unsold_stocks_cash_gain: 0.0
        };

        let sellOrderDetails = [];
        if (newLadderDetails.lad_trading_mode == "REAL") {
          const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
            cashHoldingOrder(
              convertToCurrency(newLadderDetails.lad_cash_needed),
              convertToCurrency(newLadderDetails.lad_initial_buy_price)
            );
          const buyHoldingOrderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: newLadderDetails.lad_name,
            order_user_id: id,
            order_position_id: sellOrderObject.order_position_id,
            order_ladder_id: sellOrderObject.order_ladder_id,
            order_automated: 1,
            order_open_price: actualLowerBuyOrderPrice,
            order_trading_mode: sellOrderObject.order_trading_mode,
            order_units: unitsToBuyAtLowerPrice,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: sellOrderObject.order_exchange,
            order_ticker_id: sellOrderObject.order_ticker_id,
            order_stock_name: sellOrderObject.order_stock_name,
            previous_ladder_order_id: null,
            order_follow_up: "Cash_holding_order",
            cumulative_executed_orders: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0
          };

          await createRealCashHoldingOrder(buyHoldingOrderObject);
          sellOrderDetails = await createRealTradingOrder(sellOrderObject);
        } else {
          sellOrderDetails = await createOrder(
            sellOrderObject,
            sellOrderObject.order_trading_mode
          );
        }

        const previousTradeId = await findPreviousTradeId(
          newLadderDetails.lad_id,
          id,
          res
        );

        await createSellOrderTradeRelation(
          sellOrderDetails,
          newLadderDetails,
          previousTradeId,
          res
        );
        await create_user_activity(
          `Fetching previous trade_id: ${previousTradeId}`,
          id,
          newLadderDetails.lad_id,
          {},
          "Fetch Details",
          3,
          null,
          res
        );

        type = `Open Order`;
        jsonData = {};
        jsonData.sell_entry = convertToCurrency(
          sellOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);
        await create_user_activity(
          `${sellOrderObject.order_stock_name} (${sellOrderObject.order_exchange}) Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
          sellOrderObject.order_user_id,
          sellOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        const buyOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: newLadderDetails.lad_name,
          order_user_id: id,
          order_position_id: newLadderDetails.lad_position_id,
          order_ladder_id: newLadderDetails.lad_id,
          order_automated: 1,
          order_open_price: buyPrice,
          order_trading_mode: newLadderDetails.lad_trading_mode,
          order_units: buyQty,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: newLadderDetails.lad_exchange,
          order_ticker_id: newLadderDetails.lad_ticker_id,
          order_stock_name: newLadderDetails.lad_ticker,
          previous_ladder_order_id: newLadderDetails.lad_recent_order_id,
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
          order_lad_unsold_stocks_cash_gain: 0.0
        };

        let buyOrderDetails = [];
        if (newLadderDetails.lad_trading_mode == "REAL") {
          buyOrderDetails = await createRealTradingOrder(buyOrderObject);
        } else {
          buyOrderDetails = await createOrder(
            buyOrderObject,
            buyOrderObject.order_trading_mode
          );
        }

        await createBuyOrderTradeRelation(
          buyOrderDetails,
          newLadderDetails,
          previousTradeId,
          res
        );
        type = `Open Order`;
        jsonData = {};
        jsonData.buy_entry = convertToCurrency(
          buyOrderDetails.createOrderList[0].buyPrice
        );
        jsonData.buyQuantity = convertToUnits(buyOrderObject.buyQty);
        await create_user_activity(
          `${buyOrderObject.order_stock_name} (${buyOrderObject.order_exchange}) Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
          buyOrderObject.order_user_id,
          buyOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        await create_user_activity(
          `Funds moved from ladder: ${fromLadderDetails.lad_id} to ladder: ${newLadderDetails.lad_id}.`,
          id,
          newLadderDetails.lad_id,
          {},
          "Ladder Update",
          5,
          null,
          res
        );

        return successResponse(
          res,
          200,
          "Funds successfully moved from ladder"
        );
      } else {
        throw new Error("Failed to move funds from ladeer");
      }

      // if (
      //   convertToCurrency(cn) <
      //   convertToCurrency(toLadderCashNeeded) +
      //   convertToCurrency(fromLadderCashNeeded)
      // ) {
      //   if (sell_units) {
      //     throw new BadRequestError("New cash needed is less than sum of both ladder cash needed");
      //   } else {
      //     throw new BadRequestError("Sell Units required");
      //   }
      // } else {

      // }
    } else {
      return errorResponse(
        res,
        new BadRequestError("Ladder not found", 400, ""),
        req.url
      );
    }
  } catch (error) {
    const userId = req.userId;
    await create_user_activity(
      "Error from moveFundsToLadder function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(res, error, req.url);
  }
};

const makeCashEmpty = async (req, res) => {
  try {
    const { lad_id } = req.body;
    const { userId } = req;
    const id = userId;
    if (!id || !lad_id) {
      return errorResponse(
        res,
        new BadRequestError(
          "Missing required parameters: user_id, lad_id",
          400,
          ""
        ),
        req.url
      );
    }

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        lad_user_id: id
      }
    });
    const tradingMode = ladderDetails.lad_trading_mode;

    if (!ladderDetails) {
      return errorResponse(
        res,
        new BadRequestError("Ladder not found", 400),
        req.url
      );
    } else {
      const openOrderDetails = await dd_orders.findAll({
        attributes: [
          "order_id",
          "order_stock_name",
          "order_exchange",
          "order_user_id",
          "broker_uid",
          "broker_order_id",
          "broker_gtt_id"
        ],
        where: {
          order_ladder_id: lad_id,
          order_status: "OPEN",
          isDeletedOrders: false
        },
        raw: true
      });

      if (ladderDetails.lad_trading_mode == "REAL") {
        await Promise.all(
          openOrderDetails.map(async (orderToCancel) => {
            if (orderToCancel.broker_gtt_id) {
              await cancelGTTRealOrder(orderToCancel);
            } else {
              await cancelRealOrder(orderToCancel);
            }
          })
        );
      } else {
        await Promise.all(
          openOrderDetails.map(async (orderToCancel) => {
            await cancelSimulatedOrder(orderToCancel.order_id, res);
          })
        );
      }
      const lad_inactivate_time = new Date();
      await dd_ladders_implementation.update(
        {
          lad_status: "CASH-EMPTY",
          lad_cash_needed: 0,
          lad_cash_allocated: Sequelize.literal(
            `lad_cash_allocated - ${ladderDetails.lad_cash_needed}`
          ),
          lad_cash_left: Sequelize.literal(
            `lad_cash_left - ${ladderDetails.lad_cash_needed}`
          ),
          lad_status: "INACTIVE",
          lad_inactivate_time: lad_inactivate_time,
          lad_status: "INACTIVE",
          lad_inactivate_time: lad_inactivate_time
        },
        {
          where: {
            lad_id: lad_id,
            lad_user_id: id
          }
        }
      );
      await dd_user_account_details.update(
        {
          account_unallocated_cash: Sequelize.literal(
            `account_unallocated_cash + ${ladderDetails.lad_cash_needed}`
          ),
          account_cash_for_new_ladders: Sequelize.literal(
            `account_cash_for_new_ladders + ${ladderDetails.lad_cash_needed}`
          ),
          account_cash_needed_for_active_ladders: Sequelize.literal(
            `account_cash_needed_for_active_ladders - ${ladderDetails.lad_cash_needed}`
          )
        },
        {
          where: {
            account_user_id: id,
            isAccountDetailsDeleted: false,
            account_trading_mode: tradingMode
          }
        }
      );

      let type = `Make cash empty`;
      let jsonData = {};

      jsonData.ticketNumber = ladderDetails.lad_ticker_id;
      jsonData.ladderName = ladderDetails.lad_name;
      await create_user_activity(
        `${ladderDetails.lad_ticker} (${ladderDetails.lad_exchange}) Ladder cash empty successful.`,
        id,
        lad_id,
        jsonData,
        type,
        1,
        null,
        res
      );

      return successResponse(res, 200, "Ladder cash empty successful");
    }
  } catch (error) {
    const userId = req.userId;
    await create_user_activity(
      "Error from makeCashEmpty function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while start Trading Mode."
      ),
      req.url
    );
  }
};

const putCashEmptyLadder = async (req, res) => {
  try {
    const { userId } = req;
    const id = userId;
    const { lad_id } = req.body;
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        lad_user_id: id
      }
    });
    if (!ladderDetails) {
      return res.status(400).json({
        status: false,
        message: "Ladder not found"
      });
    } else {
      await ordergenerator(lad_id, ladderDetails.lad_trading_mode, res);
    }
  } catch (error) {
    const userId = req.params.id;
    await create_user_activity(
      "Error from putCashEmptyLadder function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(res, 500, error.message);
  }
};

const getIndividualLadderDetails = async (req, res) => {
  try {
    const userId = req.userId;
    const ladId = req.body.lad_id;

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: { lad_id: ladId, lad_user_id: userId, isDeleteLadImp: false },
      raw: true
    });
    if (!ladderDetails) {
      return errorResponse(
        res,
        new NotFoundError("Ladder not Found", 400, ""),
        req.url
      );
    }
    let response = {
      lad_ladder_name: ladderDetails.lad_name,
      lad_stock_name: ladderDetails.lad_ticker,
      lad_initial_buy_quantity: ladderDetails.lad_initial_buy_quantity,
      lad_initial_purchase_price: ladderDetails.lad_initial_buy_price,
      lad_target_price: ladderDetails.lad_target_price,
      lad_default_buy_sell_quantity:
        ladderDetails.lad_default_buy_sell_quantity,
      lad_minimum_price: ladderDetails.lad_minimum_price,
      lad_status: ladderDetails.lad_status,
      lad_cash_initial_allocated: ladderDetails.lad_cash_allocated,
      lad_step_size: ladderDetails.lad_step_size
    };

    return successResponse(
      res,
      200,
      "Ladder details fetched successfully",
      response
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while creating/updating position."
      ),
      req.url
    );
    // throw err;
  }
};

const resetLadder = async (req, res) => {
  try {
    // const userId = req.params.id;
    const lad_id = req.body.lad_id;

    const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, {
      raw: true
    });

    const tickerData = { tickerId: ladderDetails.lad_ticker_id }
    const market_price = await getCurrentPriceBasedOnTradingMode(ladderDetails.lad_trading_mode, tickerData, ladderDetails.lad_user_id);

    if (ladderDetails.lad_current_quantity == 0) {
      await dd_orders.update(
        { order_status: "CANCELED" },
        {
          where: {
            order_status: "OPEN",
            order_ladder_id: lad_id,
            isDeletedOrders: false
          }
        }
      );
      const lad_inactivate_time = new Date();
      await dd_ladders_implementation.update(
        {
          lad_status: "INACTIVE",
          lad_deleted: 1,
          lad_inactivate_time: lad_inactivate_time,
          lad_delete_time: lad_inactivate_time
        },
        { where: { lad_id: ladderDetails.lad_id } }
      );

      // await decrementLadderCount(ladderDetails.lad_ticker_id);

      const ladderParameters = await calculateLadderParameters(
        ladderDetails,
        market_price
      );

      const newLadderName = await createLadderName(
        ladderDetails.lad_user_id,
        ladderDetails.lad_ticker_id
      );
      const newLadder = await createNewLadderForResetLadder(ladderDetails, ladderParameters, newLadderName);
      console.log("newLadder", newLadder);

      let orderDetails = [];
      const orderObject = createNewInitialOrderObject(newLadder);
      orderDetails = await createOrder(orderObject, newLadder.lad_trading_mode, true);
      console.log("orderDetails", orderDetails);

      const orderTradeObject = createOrderTradeObjectForInitialBuyOrder(newLadder);
      if (orderDetails.createOrderList.length > 0) {
        orderTradeObject.ot_order_id = orderDetails.createOrderList[0].order_id;
        await createOrderTrades(orderTradeObject, newLadder.lad_trading_mode, "");
      }
      await updateAccountParametersForRealAccount(ladderDetails.lad_user_id, ladderDetails.lad_trading_mode);
      return successResponse(res, 200, "ladder successfully reset.");
    }

    const sellOrderObject = {
      order_type: "SELL",
      order_status: "CLOSED",
      order_ladder_name: ladderDetails.lad_name,
      order_user_id: ladderDetails.lad_user_id,
      order_position_id: ladderDetails.lad_position_id,
      order_ladder_id: ladderDetails.lad_id,
      order_automated: 1,
      order_open_price: market_price,
      order_trading_mode: ladderDetails.lad_trading_mode,
      order_units: -ladderDetails.lad_current_quantity,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: ladderDetails.lad_ticker,
      previous_ladder_order_id: ladderDetails.lad_ticker,
      cumulative_executed_orders: 0,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0,
      order_lad_unsold_stocks_cash_gain: 0.0
    };

    await dd_orders.update(
      { order_status: "CANCELED" },
      {
        where: {
          order_status: "OPEN",
          order_ladder_id: lad_id,
          isDeletedOrders: false
        }
      }
    );

    const sellOrderDetails = await createOrder(
      sellOrderObject,
      ladderDetails.lad_trading_mode
    );

    let type = `Open Order`;
    let jsonData = {};
    jsonData.sell_entry = convertToCurrency(
      sellOrderDetails.createOrderList[0].order_open_price
    );
    jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);

    await create_user_activity(
      `${sellOrderObject.order_stock_name} (${sellOrderObject.order_exchange}) Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
      sellOrderObject.order_user_id,
      sellOrderObject.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );

    const order = {
      units: sellOrderDetails.createOrderList[0].order_units,
      price: market_price,
      productType: "LIMIT",
      orderType: "SELL",
      tickerId: ladderDetails.lad_ticker_id,
      userId: ladderDetails.lad_user_id,
      tradingMode: ladderDetails.lad_trading_mode
    };

    await dd_orders.update(
      { order_status: "CLOSED", order_execution_price: sellOrderDetails.createOrderList[0].order_open_price, order_closed_units: sellOrderObject.order_units },
      { where: { order_id: sellOrderDetails.createOrderList[0].order_id } }
    );

    const unsettledTrades = await dd_trades.findAll({
      where: { trade_ladder_id: lad_id, trade_status: "UNSETTLED" },
      raw: true,
    });

    console.log("unsettledTrades", unsettledTrades);

    if (unsettledTrades.length > 0) {
      let totalUnsettledUnits = 0;
      let totalRealizedProfit = 0;

      await Promise.all(
        unsettledTrades.map(async (trade) => {
          totalUnsettledUnits += trade.trade_unsettled_trade_units;
          totalRealizedProfit += trade.trade_realized_profit || 0;

          await dd_trades.update(
            {
              trade_status: "SETTLED",
              trade_unsettled_trade_units: 0,
              trade_settled_trade_units: trade.trade_unsettled_trade_units
            },
            { where: { trade_id: trade.trade_id } }
          );
        })
      );

      const position = await dd_positions.findOne({
        where: {
          postn_user_id: ladderDetails.lad_user_id,
          postn_id: ladderDetails.lad_position_id,
          postn_position_status: "OPEN",
          isDeletedPosition: false
        }
      });

      if (position) {
        position.postn_total_quantity -= totalUnsettledUnits;
        position.postn_realized_profit += totalRealizedProfit;

        if (position.postn_total_quantity <= 0) {
          position.postn_position_status = "CLOSED";
          position.postn_total_quantity = 0;
        }
        await position.save();
      }
    }
    const lad_inactivate_time = new Date();
    await dd_ladders_implementation.update(
      {
        lad_status: "INACTIVE",
        lad_deleted: 1,
        lad_inactivate_time: lad_inactivate_time,
        lad_delete_time: lad_inactivate_time
      },
      { where: { lad_id: ladderDetails.lad_id } }
    );

    // await decrementLadderCount(ladderDetails.lad_ticker_id);

    const newUnallocatedCash =
      convertToCurrency(sellOrderObject.order_open_price) *
        convertToUnits(ladderDetails.lad_current_quantity) +
      convertToCurrency(ladderDetails.lad_cash_needed);
    const userAccountDetails = await dd_user_account_details.findOne({
      attributes: ["account_unallocated_cash", "account_cash_needed_for_active_ladders", "account_cash_for_new_ladders"],
      where: {
        account_user_id: ladderDetails.lad_user_id,
        isAccountDetailsDeleted: false,
        account_trading_mode: ladderDetails.lad_trading_mode,
      },
      raw: true,
    });
    const newLadderCashNeeded =
      convertToCurrency(userAccountDetails.account_unallocated_cash) +
      convertToCurrency(newUnallocatedCash);
    const newCashForNewLadder =
      convertToCurrency(userAccountDetails.account_cash_for_new_ladders) +
      convertToCurrency(newUnallocatedCash);
    const newAccCashNeeded =
      convertToCurrency(userAccountDetails.account_cash_needed_for_active_ladders) -
      convertToCurrency(ladderDetails.lad_cash_needed);
    await dd_user_account_details.update(
      {
        account_unallocated_cash: newLadderCashNeeded,
        account_cash_for_new_ladders: newCashForNewLadder,
        account_cash_needed_for_active_ladders: newAccCashNeeded,
      },
      {
        where: {
          account_user_id: ladderDetails.lad_user_id,
          isAccountDetailsDeleted: false,
          account_trading_mode: ladderDetails.lad_trading_mode,
        },
      }
    );

    // ladderDetails
    const ladderParameters = calculateLadderParameters(
      ladderDetails,
      market_price
    );

    const newLadderName = await createLadderName(
      ladderDetails.lad_user_id,
      ladderDetails.lad_ticker_id
    );

    const newLadder = await createNewLadderForResetLadder(ladderDetails, ladderParameters, newLadderName);

    let orderDetails = [];
    const orderObject = createNewInitialOrderObject(newLadder);
    orderDetails = await createOrder(orderObject, newLadder.lad_trading_mode, true);
    const orderTradeObject = createOrderTradeObjectForInitialBuyOrder(newLadder);
    if (orderDetails.createOrderList.length > 0) {
      orderTradeObject.ot_order_id = orderDetails.createOrderList[0].order_id;
      await createOrderTrades(orderTradeObject, newLadder.lad_trading_mode, "");
    }
    await updateAccountParametersForRealAccount(ladderDetails.lad_user_id, ladderDetails.lad_trading_mode);
    return successResponse(res, 200, "ladder successfully reset.");
  } catch (err) {
    return errorResponse(
      res,
      500,
      "Internal server error",
      err,
      req.originalUrl
    );
    // throw err;
  }
};

const updateAccountParametersForRealAccount = async (userId, tradingMode) => {
  const accountList = await dd_user_account_details.findAll({
    where: {
      account_user_id: userId,
      account_trading_mode: tradingMode,
      isAccountDetailsDeleted: false
    }
  });

  const tradingMode = tradingMode;
  let count = 0;
  for (const accountDetails of accountList) {
    const userId = accountDetails.account_user_id;
    console.log("updateAccountParameters count", count++, userId);

    const positionList = await dd_positions.findAll({
      where: {
        postn_user_id: userId,
        postn_position_status: "OPEN",
        isDeletedPosition: false,
        postn_trading_mode: tradingMode,
      }
    })

    const ladderActiveList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_deleted: false,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode,
        lad_current_status: "CURRENT"
      }
    });

    const ladderInActiveList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "INACTIVE",
        lad_deleted: false,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode,
        lad_current_status: "CURRENT"
      }
    });


    let totalRealizedProfit = 0;
    let total_extra_cash_left = 0;
    let total_extra_cash_generated = 0;
    let total_unsold_stocks_cash_gain = 0;

    for (const positionDetails of positionList) {
      totalRealizedProfit += convertToCurrency(positionDetails.postn_realized_profit);
      total_extra_cash_left += convertToCurrency(positionDetails.postn_extra_cash_generated);
      total_extra_cash_generated += convertToCurrency(positionDetails.postn_extra_cash_generated);
      total_unsold_stocks_cash_gain += convertToCurrency(positionDetails.postn_unsold_stock_cash_gain);
    }

    let inactiveCashNeeded = 0;
    let activeCashNeeded = 0;

    for (const ladderDetails of ladderActiveList) {
      activeCashNeeded += convertToCurrency(ladderDetails.lad_cash_needed);
    }

    for (const ladderDetails of ladderInActiveList) {
      inactiveCashNeeded += convertToCurrency(ladderDetails.lad_cash_needed);
    }


    await dd_user_account_details.update(
      {
        account_cash_for_new_ladders: convertToCurrency(accountDetails.account_unallocated_cash) + convertToCurrency(total_extra_cash_generated),
        account_extra_cash_left: total_extra_cash_left - convertToCurrency(accountDetails.account_cash_withdrawn),
        account_extra_cash_generated: total_extra_cash_generated,
        account_realized_profit: totalRealizedProfit,
        account_unsold_stocks_cash_gain: total_unsold_stocks_cash_gain,
        account_cash_needed_for_active_ladders: activeCashNeeded,
        account_cash_needed_for_inactive_ladders: inactiveCashNeeded,
      },
      {
        where: {
          account_id: accountDetails.account_id
        }
      }
    );

  }
}

const recreateLadderForIndividualUser = async (req, res) => {
  try {
    const { userId, tradingMode } = req.body;
    await recreateLadder(userId, tradingMode);
    return successResponse(res, 200, "ladder successfully recreate.");
  } catch (err) {
    console.log(err);
    return errorResponse(
      res,
      500,
      "Internal server error",
      err,
      req.originalUrl
    );
    // throw err;
  }
};

const recreateLadderForAllUser = async (req, res) => {
  try {
    const { tradingMode } = req.body;
    const userAccountList = await dd_user_account_details.findAll(
      {
        attributes: ["account_user_id"],
        where: { account_trading_mode: tradingMode, isAccountDetailsDeleted: false },
        raw: true
      }
    );

    for (const userAccount of userAccountList) {
      const userId = userAccount.account_user_id;
      await recreateLadder(userId, tradingMode);
    }

    return successResponse(res, 200, "ladder successfully recreate.");
  } catch (error) {
    console.log(error);
    return errorResponse(res, 500, error.message);
  }
};

module.exports = {
  getImplementedLaddersPostMethod,
  getIndividualLadderDetails,
  getLadderdefinition,
  saveLadderDefinition,
  validateCash,
  fetchLadderCreationTickers,
  implementTheLadder,
  getImplementedLadders,
  updateLadder,
  updateLadderImplementationStatus,
  softDeleteLadderApi,
  handleLadderStartStopStatus,
  updateAccountAndLadderCash,
  fetchAllActiveSimulationTickers,
  updateLadderImplementationAllLadderStatus,
  mergeLadders,
  downloadLadderCsv,
  updateLadderOrderSize,
  updateLadderStepSize,
  updateLadderTargetPrice,
  moveFundsToLadder,
  makeCashEmpty,
  putCashEmptyLadder,
  resetLadder,
  recreateLadderForIndividualUser,
  recreateLadderForAllUser,
  reorderSelectedStocks
};
