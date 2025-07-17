const {
  dd_ladders_implementation,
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
  getMarketPrice,
  checkIsBrokerHasEnoughCash,
  checkLadderLimitForUser,
} = require("./ladderMethods");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const {
  dd_registrations,
  dd_user_configurations,
} = require("../../util/associations");
const {
  getLadderCreationTickers,
} = require("../selectedStocks/selectedStockMethods");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const {
  dd_ladders_definition,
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
} = require("../order/orderMethods");
const {
  addLadderCashNeededInAccountUnallocatedCash,
  updateAccountPerformanceParameters,
  updateAccountCalculatedValuesParameters,
} = require("../account/accountUpdateMethods");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const {
  createOrderTrades,
  updateOrdersTradePerformanceParameters,
  updateOrdersTradeRelationParameters,
} = require("../orderTrade/orderTradeMethods");
const {
  calculateCashGain,
  calculateExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateCashNeededForCurrentOrder,
  calculateCashNeededForPreviousOrder,
  calculateNewCashNeededForCurrentOrder,
  calculateFutureStockToBuyAndUpdate,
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
  AuthorizationError,
} = require("../errorhandler/responseHandler");
const { dd_orders } = require("../../models/order/orderModel");
const ladder = require("../../validation/ladder");
const nodemailer = require("../nodemailer");
const {
  updateOrdersTradeStatusParameters,
  updateOrderTradesParameters,
} = require("../orderTrade/orderUpdateMethods");
const {
  createTrade,
  updateTradeRelationParameters,
  findPreviousTradeId,
} = require("../trade/tradeMethods");
const {
  updateLadderStatusParameters,
  updateLadderRelationParameters,
  updateLadderPerformanceParameters,
  updateLadderCalculatedParameters,
} = require("./ladderUpdateMethods");

const {
  fetchLadderQuantity,
} = require("../reuse/reusableMethods");
const {
  handleLimitOrdersValidations,
} = require("../order/orderValidationMethods");
const { Op } = require("sequelize");
const {
  checkBlockEmailListAndSendEmail,
} = require("../cronScheduler/cronMethods");
const {
  dd_ticker_with_ladder,
} = require("../../models/tickerWithLadder/tickerWithLadderModel");
const {
  fetchDefaultBuySellQtyOfLadder,
  fetchLadderStepSize,
} = require("../reuse/reuseable2Methods");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { handleWebsocket } = require("../websocket/websocketController");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { dd_broker } = require("../../models/broker/brokerModel");
const {
  createRealTradingOrder,
} = require("../websocket/angelOneWebSocket/brokerWebSocketService");
const {
  updatePrevClosePriceInDDStockTbl,
} = require("../smartAPIs/smartApiFunctions");
const {
  calculateLadderParameters,
} = require("../resetAccount/resetAccountMethod");
const { addOrderInRedisOrderBook } = require("../order/orderBookRedis");
const TradingService = require("../../broker/tradingService");
const { cashHoldingOrder } = require("../order/cashNeededholding");
const {
  dd_subscriptions,
} = require("../../models/transactions/ddSubscribtionModel");
const {
  dd_subscription_plans,
} = require("../../models/subscriptionPlan/ddSubscriptionPlanModels");
const {
  dd_razorpay_transactions,
} = require("../../models/transactions/ddRazorpayModel");

const implementTheLadder = async (req, res, next) => {
  const transaction = await sequelizeInstance.transaction();
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;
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
      estimated_extra_cash_per_month,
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
        ticker_issuer_name: "Harshal Maheshram LTD.",
      };
    } else {
      stockDetails = await findNameAndExchange(lad_ticker_id);
      ticker = stockDetails.ticker;
      stockExchange = stockDetails.ticker_exchange;
    }
    const newLadderName = await createLadderName(userId, lad_ticker_id);

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode },
      transaction,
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
        estimated_extra_cash_per_month: estimated_extra_cash_per_month,
      },
      { transaction }
    );

    let userStock = await dd_user_stock.findOne({
      where: {
        trading_mode: tradingMode,
        us_ticker_id: lad_ticker_id,
        user_id: userId,
        isDeleteUserStock: false,
      },
      transaction,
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
          trading_mode: tradingMode,
        },
        { transaction }
      );
    }

    if (userStock.us_number_of_ladder == 0) {
      await dd_user_stock.update(
        {
          us_simulated_price: lad_initial_buy_price,
        },
        {
          where: {
            user_id: userId,
            us_ticker: ticker,
          },
          transaction,
        }
      );
    }

    await dd_user_stock.increment("us_number_of_ladder", {
      by: 1,
      where: { us_ticker_id: lad_ticker_id, user_id: userId },
      transaction,
    });

    let findDdStock = await dd_stock.findOne({
      where: { ticker_id: lad_ticker_id },
      transaction,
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
          stock_issuer_name: stockDetails.ticker_issuer_name,
        },
        { transaction }
      );
    }

    await dd_stock.update(
      {
        ticker_exchange: stockExchange,
        stock_security_code: stockDetails.ticker_security_code,
        stock_isin_no: stockDetails.ticker_isin_no,
      },
      {
        where: {
          ticker_id: lad_ticker_id,
          [Op.or]: [
            { ticker_exchange: null },
            { stock_security_code: null },
            { stock_isin_no: null },
          ],
        },
        transaction,
      }
    );

    await dd_stock.increment("number_of_ladder", {
      by: 1,
      where: { ticker_id: lad_ticker_id },
      transaction,
    });

    await updatePrevClosePriceInDDStockTbl(
      stockDetails.ticker_security_code,
      stockExchange
    );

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
      ),
    };
    await create_user_activity(
      `${ladderImplementationDetails.dataValues.lad_ticker} ${ladderImplementationDetails.dataValues.lad_name} Created.`,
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
      lad_initial_buy_price,
    } = req.body;
    console.log("lad_initial_buy_price", lad_initial_buy_price);
    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode },
      transaction,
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
        recent_run: recentRun?.dataValues?.recent_run_id,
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
          isDeleteLadImp: false,
        },
        raw: true,
      });
    } else {
      ladderDetails = await dd_ladders_implementation.findAll({
        attributes: { exclude: ["lad_deleted", "createdAt", "updatedAt"] },
        where: {
          lad_user_id: userId,
          lad_deleted: 0,
          lad_trading_mode: tradingMode,
          isDeleteLadImp: false,
          lad_ticker: tickerName,
        },
        raw: true,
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
          isDeletedOrders: false,
        },
        raw: true,
      });
      if (orderList.length === 0) {
        orderList = await dd_orders.findAll({
          where: {
            order_user_id: userId,
            order_status: "OPEN",
            order_trading_mode: tradingMode,
            order_position_id: ladder.lad_position_id,
            isDeletedOrders: false,
          },
          raw: true,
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
    const ladderDetails = await dd_ladders_implementation.findAll({
      attributes: { exclude: ["lad_deleted", "createdAt", "updatedAt"] },
      where: {
        lad_user_id: userId,
        lad_deleted: 0,
        lad_trading_mode: tradingMode,
        isDeleteLadImp: false,
      },
      raw: true,
    });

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
          isDeletedOrders: false,
        },
        raw: true,
      });
      if (orderList.length === 0) {
        orderList = await dd_orders.findAll({
          where: {
            order_user_id: userId,
            order_status: "OPEN",
            order_trading_mode: tradingMode,
            order_position_id: ladder.lad_position_id,
            isDeletedOrders: false,
          },
          raw: true,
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

const getLadderdefinition = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const ladderDefinitionDetails = await dd_ladders_definition.findAll({
      where: { lad_definition_user_id: userId, lad_definition_deleted: 0 },
      raw: true,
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
        "account_extra_cash_generated",
      ],
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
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
              "lad_num_of_steps_above",
            ],
            where: {
              lad_user_id: userId,
              lad_ticker_id: ticker.ss_ticker_id,
              lad_deleted: 0,
              lad_trading_mode: tradingMode,
              isDeleteLadImp: false,
            },
            raw: true,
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
      "lad_minimum_price",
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
    isolationLevel: Sequelize.Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
  });

  try {
    const userId = convertToUnits(req.userId);
    const ladderId = convertToUnits(req.body.lad_id);
    const ladderStatus = req.body.lad_status;
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: ladderId,
        lad_user_id: userId,
        isDeleteLadImp: false,
      },
      transaction: t,
    });

    if (ladderDetails) {
      if (ladderDetails.lad_status == "CASH-EMPTY") {
        return res.status(400).json({
          status: false,
          message: "Ladder is cash empty, so it can not be activated",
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
          isDeleteLadImp: false,
        },
        transaction: t,
      });
    const ladderImplementationDetails =
      await dd_ladders_implementation.findByPk(ladderId, {
        raw: true,
        transaction: t,
      });

    console.log("ladderImplementationDetails", ladderImplementationDetails);
    const {
      account_cash_needed_for_inactive_ladders,
      account_cash_needed_for_active_ladders,
    } = await dd_user_account_details.findOne({
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
      transaction: t,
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
        isAccountDetailsDeleted: false,
      },
      transaction: t,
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
      `${ladderImplementationDetails.lad_ticker} ${ladderImplementationDetails.lad_name} Updated`,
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
        lad_trading_mode: tradingMode,
      },
      raw: true,
      transaction: t,
    });

    const userDetails = await dd_registrations.findOne({
      attributes: ["reg_trading_status"],
      where: { reg_id: userId },
      raw: true,
      transaction: t,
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
  try {
    const userId = convertToUnits(req.userId);
    const ladderStatus = req.body.lad_status;
    const tradingMode = req.current_trading_mode;
    const userLadders = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_deleted: 0,
        lad_trading_mode: tradingMode,
      },
    });

    if (userLadders.length === 0) {
      return errorResponse(
        res,
        new BadRequestError("Ladder Not Found", 400, ""),
        req.url
      );
    }

    const checkSubscribePlan = await dd_razorpay_transactions.findOne({
      where: { reg_id: userId, status: "paid" },
      order: [["created_at", "DESC"]],
      raw: true,
    });

    if (!checkSubscribePlan && tradingMode == "REAL") {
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

    let allowedLimit = 0;
    const amount = Number(checkSubscribePlan?.amount);
    if (amount === 30000) allowedLimit = 2;
    else if (amount === 100000) allowedLimit = 10;
    else if (amount === 300000) allowedLimit = 15;
    else if (amount === 500000) allowedLimit = Infinity;

    const updateLadderData = {};
    const updateAccountData = {};
    console.log("here is the userLadders: ", userLadders);
    for (let i = 0; i < userLadders.length; i++) {
      const {
        account_cash_needed_for_inactive_ladders,
        account_cash_needed_for_active_ladders,
      } = await dd_user_account_details.findOne({
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
          isAccountDetailsDeleted: false,
        },
        raw: true,
      });
      if (ladderStatus === "INACTIVE") {
        const lad_inactivate_time = new Date();
        updateLadderData.lad_status = "INACTIVE";
        updateLadderData.lad_inactivate_time = lad_inactivate_time;
        updateAccountData.account_cash_needed_for_inactive_ladders =
          convertToCurrency(account_cash_needed_for_inactive_ladders) +
          convertToCurrency(userLadders[i].lad_cash_needed);
      } else {
        if (ladderStatus === "ACTIVE" && userLadders.lad_status !== "ACTIVE") {
          if (checkSubscribePlan) {
            const currentActiveCount = await dd_ladders_implementation.count({
              where: {
                lad_user_id: userId,
                lad_status: "ACTIVE",
                lad_trading_mode: tradingMode,
                isDeleteLadImp: false,
                lad_deleted: false,
              },
            });

            if (
              allowedLimit !== Infinity &&
              currentActiveCount >= allowedLimit
            ) {
              const subscriptionDate = moment(checkSubscribePlan.created_at);
              const today = moment();

              if (today.diff(subscriptionDate, "days") > 30) {
                throw new Error(
                  "Subscription has expired. Please renew to activate ladders."
                );
              }
              return errorResponse(
                res,
                new BadRequestError(
                  `You can create a maximum of ${allowedLimit} active ladders for this subscription plan.`,
                  400,
                  ""
                ),
                req.url
              );
            }
          }

          const lad_activate_time = new Date();
          updateLadderData.lad_status = "ACTIVE";
          updateLadderData.lad_activate_time = lad_activate_time;
          updateAccountData.account_cash_needed_for_inactive_ladders =
            convertToCurrency(account_cash_needed_for_inactive_ladders) -
            convertToCurrency(userLadders[i].lad_cash_needed);
        }
        if (ladderStatus !== userLadders[i].lad_status) {
          const isLadderImplementationStatusUpdated =
            await dd_ladders_implementation.update(updateLadderData, {
              where: { lad_id: userLadders[i].lad_id },
            });

          await dd_user_account_details.update(updateAccountData, {
            where: {
              account_user_id: userId,
              account_trading_mode: tradingMode,
              isAccountDetailsDeleted: false,
            },
            raw: true,
          });
        }

        return successResponse(res, 200, "Success");
      }
    }
  } catch (error) {
    console.log("error", error);
    const userId = convertToUnits(req.params.id);
    await create_user_activity(
      "Error from updateLadderImplementationAllLadderStatus function",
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

const softDeleteLadderApi = async (req, res) => {
  try {
    const userId = req.userId;
    const { lad_id, productType, limitPrice } = req.body;
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        lad_user_id: userId,
        isDeleteLadImp: false,
      },
    });
    if (!ladderDetails) {
      throw new NotFoundError("Ladder not found");
    }

    const tickerData = { tickerId: ladderDetails.lad_ticker_id }
    const price = await getCurrentPriceBasedOnTradingMode(ladderDetails.lad_trading_mode, tickerData, userId);
    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: ladderDetails.lad_trading_mode },
    });

    const previousOrders = await dd_orders.findAll({
      where: {
        order_ladder_id: lad_id,
        order_status: "OPEN",
        isDeletedOrders: false,
      },
      raw: true,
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

    if (convertToUnits(ladderDetails.lad_current_quantity) <= 0) {
      const lad_inactivate_time = new Date();
      await dd_ladders_implementation.update(
        {
          lad_deleted: 1,
          lad_status: "INACTIVE",
          lad_inactivate_time: lad_inactivate_time,
          lad_delete_time: lad_inactivate_time,
        },
        { where: { lad_id: ladderDetails.lad_id } }
      );

      // let cashHoldingOrders = [];
      if (ladderDetails.lad_trading_mode === "REAL") {
        const userAccount = await dd_user_account_details.findOne({
          where: {
            account_user_id: userId,
            isAccountDetailsDeleted: false,
            account_trading_mode: ladderDetails.lad_trading_mode,
          },
          raw: true,
        });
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
            ),
          },
          {
            where: {
              account_user_id: userId,
              account_trading_mode: ladderDetails.lad_trading_mode,
              isAccountDetailsDeleted: false,
            },
          }
        );
      } else {
        const lad_inactivate_time = new Date();
        await dd_ladders_implementation.update(
          {
            lad_deleted: 1,
            lad_status: "INACTIVE",
            lad_inactivate_time: lad_inactivate_time,
            lad_delete_time: lad_inactivate_time,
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
            ),
          },
          {
            where: {
              account_user_id: userId,
              account_trading_mode: ladderDetails.lad_trading_mode,
              isAccountDetailsDeleted: false,
            },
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
        isDeletedOrders: false,
      },
      raw: true,
      order: [["createdAt", "DESC"]],
    });

    const orderData = {
      order_type: "SELL",
      order_status: "OPEN",
      order_user_id: userId,
      order_position_id: ladderDetails.lad_position_id,
      order_automated: true,
      order_open_price: productType == "LIMIT" ? limitPrice : price,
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
      cumulative_executed_orders: 0,
    };

    const previousTradeId = await findPreviousTradeId(
      ladderDetails.lad_id,
      userId,
      res
    );

    let sellOrderDetails = [];
    if (ladderDetails.lad_trading_mode === "REAL") {
      sellOrderDetails = await createRealTradingOrder(orderData, {
        orderType: productType,
      });
      await createSellOrderTradeRelation(
        sellOrderDetails,
        ladderDetails,
        previousTradeId,
        res
      );
      return successResponse(
        res,
        200,
        "Success",
        "Sell order for ladder successfully created."
      );
    } else {
      sellOrderDetails = await createOrder(orderData, orderData.order_trading_mode);
      await createSellOrderTradeRelation(
        sellOrderDetails,
        ladderDetails,
        previousTradeId,
        res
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
      tradingMode: ladderDetails.lad_trading_mode,
    };

    const brokerOrderDetails = await simulatedBroker(order);

    if (brokerOrderDetails.status == "Executed") {
      let type = `SELL Trade Execute`;
      let jsonData = {};

      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = order.id;
      jsonData.sellQuantity = order.units;

      await create_user_activity(
        `${orderData.order_stock_name} SELL Order Executed For Delete Ladder: ${ladderDetails.lad_id}`,
        order.userId,
        orderData.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );

      const cashGain = await calculateCashGain(
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );

      await create_user_activity(
        `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
        order.userId,
        orderData.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const extraCashGenerated = 0;
      const { totalRealizedProfit, totalUnsoldStockCashGain } =
        await calculateRealizedProfitAndUnsoldStocksCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice,
          orderData.order_ladder_id,
          extraCashGenerated,
          res
        );

      await create_user_activity(
        `Calculated totalRealizedProfit: ${totalRealizedProfit} & totalUnsoldStockCashGain: ${totalUnsoldStockCashGain} for current order ${order.id}`,
        order.userId,
        orderData.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await updateOrdersTradePerformanceParameters(
        order.id,
        totalRealizedProfit,
        res
      );

      await updateOrderTradesParameters(
        order.id,
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );

      const orderTradeData = await updateOrdersTradeRelationParameters(
        order.id,
        null,
        orderData.order_ladder_id,
        null,
        res
      );

      await updateOrderStatusParameters(
        order.id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderData.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
        res
      );

      await updateNumberOfTradesCountOfLadder(orderData.order_ladder_id);
      await updateOrderPerformanceParameters(
        order.id,
        totalRealizedProfit,
        extraCashGenerated,
        res
      );

      const previousTradeId = await findPreviousTradeId(
        orderData.order_ladder_id,
        orderData.order_user_id,
        res
      );

      await updateLadderStatusParameters(
        orderData.order_ladder_id,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderData.order_units,
        true,
        orderData.order_open_price,
        null,
        res
      );

      await updateLadderRelationParameters(
        orderData.order_ladder_id,
        previousTradeId,
        null,
        res
      );

      await updateLadderPerformanceParameters(
        orderData.order_ladder_id,
        extraCashGenerated,
        totalRealizedProfit,
        res
      );

      await updateLadderCalculatedParameters(
        orderData.order_ladder_id,
        totalUnsoldStockCashGain,
        res
      );

      await updateOrdersTradeRelationParameters(
        orderData.order_id,
        previousTradeId,
        null,
        null,
        res
      );

      await updateLadderRecentOrderAndPrevNextParameters(
        orderData.order_ladder_id,
        order.id
      );

      const positionDetails = await createOrUpdatePosition(
        cashGain,
        brokerOrderDetails.executedUnits,
        totalRealizedProfit,
        extraCashGenerated,
        sellOrderDetails.createOrderList[0],
        totalUnsoldStockCashGain,
        res
      );

      const checkTickerPositionExist = await dd_positions.findOne({
        attributes: ["postn_total_quantity"],
        where: {
          postn_ticker_id: orderData.order_ticker_id,
          postn_user_id: orderData.order_user_id,
          postn_trading_mode: orderData.order_trading_mode,
          postn_position_status: "OPEN",
          isDeletedPosition: false,
        },
        raw: true,
      });

      if (
        checkTickerPositionExist &&
        convertToUnits(checkTickerPositionExist.postn_total_quantity) == 0
      ) {
        await dd_positions.update(
          { postn_position_status: "CLOSED" },
          {
            where: {
              postn_ticker_id: orderData.order_ticker_id,
              postn_user_id: orderData.order_user_id,
              postn_trading_mode: orderData.order_trading_mode,
              postn_position_status: "OPEN",
              isDeletedPosition: false,
            },
          }
        );
      }

      console.log("positionDetails______________softDelete", positionDetails);

      await updateAccountPerformanceParameters(
        sellOrderDetails.createOrderList[0],
        totalRealizedProfit,
        extraCashGenerated
      );

      await updateAccountCalculatedValuesParameters(
        sellOrderDetails.createOrderList[0],
        totalUnsoldStockCashGain,
        null
      );

      await updateTradeRelationParameters(
        previousTradeId,
        positionDetails.postn_id,
        res
      );

      const lad_inactivate_time = new Date();
      await dd_ladders_implementation.update(
        {
          lad_deleted: 1,
          lad_status: "INACTIVE",
          lad_inactivate_time: lad_inactivate_time,
          lad_delete_time: lad_inactivate_time,
        },
        { where: { lad_id: ladderDetails.lad_id } }
      );

      await dd_user_account_details.update(
        {
          account_unallocated_cash: Sequelize.literal(
            `account_unallocated_cash + ${cashGain} + ${ladderDetails.lad_cash_needed}`
          ),
          account_cash_for_new_ladders: Sequelize.literal(
            `account_cash_for_new_ladders + ${cashGain} + ${ladderDetails.lad_cash_needed}`
          ),
          account_cash_needed_for_active_ladders: Sequelize.literal(
            `account_cash_needed_for_active_ladders - ${ladderDetails.lad_cash_needed}`
          ),
        },
        {
          where: {
            account_user_id: order.userId,
            account_trading_mode: ladderDetails.lad_trading_mode,
            isAccountDetailsDeleted: false,
          },
        }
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
        trading_mode: tradingMode,
      },
      raw: true,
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
        broker_name: "AngelOne",
      },
      raw: true,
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
        account_trading_mode: req.current_trading_mode,
      },
      raw: true,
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
        isAccountDetailsDeleted: false,
      },
      raw: true,
    });
    console.log("accountDetails---------");

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode },
    });
    await dd_ladders_implementation.update(
      { recent_run: recentRun?.dataValues?.recent_run_id },
      {
        where: {
          lad_user_id: userId,
          lad_trading_mode: tradingMode,
          lad_id: ladId,
        },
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
          account_cash_for_new_ladders: newAccountCashLeftForNewLadders,
        },
        {
          where: {
            account_user_id: userId,
            account_trading_mode: tradingMode,
            isAccountDetailsDeleted: false,
          },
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
          account_cash_for_new_ladders: newAccountCashLeftForNewLadders,
        },
        {
          where: {
            account_user_id: userId,
            account_trading_mode: tradingMode,
            isAccountDetailsDeleted: false,
          },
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
        [
          Sequelize.fn("DISTINCT", Sequelize.col("lad_ticker_id")),
          "lad_ticker_id",
        ],
        "lad_ticker",
        "lad_initial_buy_price",
      ],
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_deleted: 0,
        lad_trading_mode: tradingMode,
        isDeleteLadImp: false,
      },
      raw: true,
    });

    for (const ticker of activeSimulationTickers) {
      ticker.lad_initial_buy_price = convertToCurrency(
        ticker.lad_initial_buy_price
      );

      const tickerData = { tickerId: ticker.lad_ticker_id }
      const simulatePrice = await getCurrentPriceBasedOnTradingMode(tradingMode, tickerData, userId);

      ticker.lad_current_price = convertToCurrency(simulatePrice);
      let allActiveLadderList = await dd_ladders_implementation.findAll({
        where: {
          lad_user_id: userId,
          lad_status: "ACTIVE",
          lad_ticker_id: ticker.lad_ticker_id,
          lad_deleted: false,
          isDeleteLadImp: false,
        },
        raw: true,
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
      throw new BadRequestError("At least two ladder IDs are required to merge.");
    }

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: user_id, trading_mode: tradingMode },
    });

    const fetchLadders = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: user_id,
        lad_id: ladder_ids,
      },
    });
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
      },
      { where: { lad_id: ladder_ids, lad_user_id: user_id } }
    );

    const previousOrders = await dd_orders.findAll({
      where: {
        order_status: "OPEN",
        order_ladder_id: { [Op.in]: ladder_ids },
        order_user_id: user_id,
        isDeletedOrders: false,
      },
      raw: true,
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

    const ladder1 = fetchLadders[0];
    const ladder2 = fetchLadders[1];

    const r1 = convertToUnits(ladder1.lad_initial_buy_quantity) / (convertToCurrency(ladder1.lad_target_price) - convertToCurrency(ladder1.lad_initial_buy_price))
    const r2 = convertToUnits(ladder2.lad_initial_buy_quantity) / (convertToCurrency(ladder2.lad_target_price) - convertToCurrency(ladder2.lad_initial_buy_price))
    const r3 = r1 + r2;
    const P1 = convertToCurrency(ladder1.lad_last_trade_price);
    const P2 = convertToCurrency(ladder2.lad_last_trade_price);
    const P3 = convertToCurrency((((P1 * r1) + (P2 * r2)) / (r1 + r2)).toFixed(2));
    const i3 = convertToUnits(ladder1.lad_initial_buy_quantity) + convertToUnits(ladder2.lad_initial_buy_quantity);
    const Q3 = convertToUnits(ladder1.lad_current_quantity) + convertToUnits(ladder2.lad_current_quantity);
    const T3 = P3 + (convertToUnits(Q3) / r3);
    const P03 = T3 - (convertToUnits(i3) / r3);
    const Na3 = (convertToCurrency(ladder1.lad_num_of_steps_above) + convertToCurrency(ladder2.lad_num_of_steps_above)) / 2;
    const D3 = Math.round(i3 / Na3)
    const S3 = D3 / r3;
    const nb3 = P3 / S3;

    console.log("P1__________", P1)
    console.log("P2__________", P2)
    console.log("P3__________", P3)
    console.log("i3__________", i3)
    console.log("Q3__________", Q3)
    console.log("T3__________", T3)
    console.log("P03__________", P03)
    console.log("Na3__________", Na3)
    console.log("D3__________", D3)
    console.log("S3__________", S3)

    const averagePurchasePrice = (P03 - ((Q3 - i3) * S3) / D3) / 2;
    const newCurrentFutureStockToBuy = Math.floor(nb3 * D3);
    const cashNeededForCurrentOrder = newCurrentFutureStockToBuy * averagePurchasePrice;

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
    merge_ladder_data.lad_name = newLadderName;
    merge_ladder_data.lad_cash_needed = cashNeededForCurrentOrder;
    merge_ladder_data.lad_cash_gain = totalCashGain;
    merge_ladder_data.future_stock_to_buy = newCurrentFutureStockToBuy;
    merge_ladder_data.lad_last_trade_order_price = P3;
    merge_ladder_data.lad_initial_buy_executed = 1;
    merge_ladder_data.lad_cash_assigned = merge_ladder_data.lad_cash_allocated;
    merge_ladder_data.lad_cash_left = convertToCurrency(ladder1.lad_cash_left) + convertToCurrency(ladder2.lad_cash_left);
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
        trade_status: "UNSETTLED",
      },
    });

    async function updateTradDetails(currId, tradeId) {
      await dd_trades.update(
        { trade_previous_trade_id: currId },
        {
          where: {
            trade_ladder_id: mergedLadder.lad_id,
            trade_id: tradeId,
            trade_status: "UNSETTLED",
          },
          raw: true,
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
            trade_status: "UNSETTLED",
          },
          raw: true,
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
          lad_trading_mode: tradingMode,
        },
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
      order_unsettled_trade_units: 0,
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
        order_unsettled_trade_units: 0,
      };

      await createRealCashHoldingOrder(buyHoldingOrderObject);
      // await modifyRealCashHoldingOrder(buyHoldingOrderObject);
      sellOrderDetails = await createRealTradingOrder(sellOrderData);
    } else {
      sellOrderDetails = await createOrder(
        sellOrderData,
        merge_ladder_data.lad_trading_mode,
      );
    }

    await createSellOrderTradeRelation(
      sellOrderDetails,
      mergedLadder,
      previousTradeId,
      res
    );

    if (tradingMode == "REALTIME-PAPER") {
      await addOrderInRedisOrderBook(
        sellOrderData.order_stock_name,
        sellOrderData.order_exchange,
        sellOrderDetails.createOrderList[0].order_open_price,
        sellOrderDetails.createOrderList[0].order_id,
        "SELL"
      );
    }
    await dd_orders.update(
      { recent_run: recentRun?.dataValues?.recent_run_id },
      {
        where: {
          order_id: sellOrderDetails?.createOrderList[0]?.order_id,
          order_user_id: user_id,
          order_trading_mode: merge_ladder_data.lad_trading_mode,
        },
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
      order_unsettled_trade_units: 0,
    };

    let buyOrderDetails = [];
    if (tradingMode == "REAL") {
      buyOrderDetails = await createRealTradingOrder(buyOrderData);
    } else {
      buyOrderDetails = await createOrder(
        buyOrderData,
        merge_ladder_data.lad_trading_mode,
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

    if (tradingMode == "REALTIME-PAPER") {
      await addOrderInRedisOrderBook(
        buyOrderData.order_stock_name,
        buyOrderData.order_exchange,
        buyOrderDetails.createOrderList[0].order_open_price,
        buyOrderDetails.createOrderList[0].order_id,
        "BUY"
      );
    }
    await dd_orders.update(
      { recent_run: recentRun?.dataValues?.recent_run_id },
      {
        where: {
          order_id: buyOrderDetails?.createOrderList[0]?.order_id,
          order_user_id: user_id,
          order_trading_mode: merge_ladder_data.lad_trading_mode,
        },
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
        "lad_exchange",
      ],
      where: {
        lad_user_id: userId,
        lad_trading_mode: req.current_trading_mode,
        isDeleteLadImp: false,
      },
      raw: true,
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
      raw: true,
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
        cid: "csvLogo@123",
      },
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
        "Please check your email inbox to ensure you received the email. If you do not see the email, check your spam folder or contact support if further assistance is needed.",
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
      lad_step_size,
    } = req.body;
    const { userId } = req;
    const id = userId;
    const ladderObject = {
      lad_step_size: parseFloat(lad_step_size),
      lad_default_buy_sell_quantity: lad_default_buy_sell_quantity,
      lad_num_of_steps_above: lad_num_of_steps_above,
      lad_num_of_steps_below: lad_num_of_steps_below,
    };

    const ladder = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        lad_user_id: id,
      },
    });
    const currentFutureStockToBuy = convertToUnits(ladder.future_stock_to_buy);
    const currentStockOwn = convertToUnits(ladder.lad_current_quantity);
    const averagePurchasePrice =
      (convertToCurrency(ladder.lad_initial_buy_price) -
        ((currentStockOwn - convertToUnits(ladder.lad_initial_buy_quantity)) *
          convertToCurrency(lad_step_size)) /
          convertToUnits(lad_default_buy_sell_quantity)) /
      2;

    const cashNeededForCurrentOrder =
      averagePurchasePrice * convertToUnits(currentFutureStockToBuy);
    ladderObject.lad_cash_needed = cashNeededForCurrentOrder;

    const ladderUpdate = await modifyLadder(lad_id, id, ladderObject);
    if (ladderUpdate) {
      // Cancel both the buy sell order
      const previousOrders = await dd_orders.findAll({
        where: {
          order_user_id: id,
          order_ladder_id: lad_id,
          order_status: "OPEN",
          order_follow_up: "Buy&Sell",
          isDeletedOrders: false,
        },
        raw: true,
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

      const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, {
        raw: true,
      });

      let currentPrice = null;
      if (ladderDetails.lad_trading_mode == "REAL") {
        const user = { broker: "AngelOne", userId: ladderDetails.lad_user_id };
        const traTradingService = new TradingService(user);
        const ltp_data = await traTradingService.getLatestPrice(
          ladderDetails.lad_ticker_id
        );
        currentPrice = ltp_data.ltp;
      }
      else if (ladderDetails.lad_trading_mode == "REALTIME-PAPER") {
        const tickerDetails = { tickerId: ladderDetails.lad_ticker_id, ticker: ladderDetails.lad_ticker, exchange: ladderDetails.lad_exchange }
        currentPrice = await getLatestStockPrice(tickerDetails);
      }
      else if (ladderDetails.lad_trading_mode == "SIMULATION-PAPER") {
        currentPrice = await getUserSimulatedPrice(ladderDetails.lad_ticker_id, ladderDetails.lad_user_id);
      }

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

      const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
        lad_id
      );
      console.log(ladderDefaultBuySellQty, "fetchDefaultBuySellQtyOfLadder");
      const ladderStepSize = await fetchLadderStepSize(lad_id);
      const ladderQuantity = await fetchLadderQuantity(lad_id);

      const lad_last_trade_order_price =
        ladderDetails.lad_last_trade_order_price;

      const lastExecutedOrder = await dd_orders.findOne({
        attributes: ["order_id", "cumulative_executed_orders"],
        where: {
          order_ladder_id: ladderDetails.lad_id,
          order_status: "CLOSED",
          isDeletedOrders: false,
        },
        raw: true,
        order: [["createdAt", "DESC"]],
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
        previous_ladder_order_id: null,
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };
      const sellOrderData = {
        ...orderBaseData,
        order_type: "SELL",
        order_units: -ladderDefaultBuySellQty,
        order_open_price:
          convertToCurrency(currentPrice) + convertToCurrency(ladderStepSize),
      };
      const buyOrderData = {
        ...orderBaseData,
        order_type: "BUY",
        order_units: ladderDefaultBuySellQty,
        order_open_price:
          convertToCurrency(currentPrice) - convertToCurrency(ladderStepSize),
      };

      const previousTradeId = await findPreviousTradeId(
        ladderDetails.lad_id,
        id,
        res
      );

      if (tradingMode == "REAL") {
        let { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
          cashHoldingOrder(
            convertToCurrency(ladderDetails.lad_cash_needed),
            convertToCurrency(ladderDetails.lad_initial_buy_price)
          );
        let buyHoldingOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: ladderDetails.lad_name,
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
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
        };

        await modifyRealCashHoldingOrder(buyHoldingOrderObject);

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

        let type = "Open Order";
        let jsonData = {};
        jsonData.sell_entry = convertToCurrency(
          sellOrderPlaced.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(
          sellOrderPlaced.createOrderList[0].order_units
        );
        await create_user_activity(
          `${sellOrderPlaced.createOrderList[0].order_stock_name} Sell Order Created. ${sellOrderPlaced.createOrderList[0].order_id}`,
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
          `${buyOrderPlaced.createOrderList[0].order_stock_name} Buy Order Created. ${buyOrderPlaced.createOrderList[0].order_id}`,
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
          ladderDetails.lad_trading_mode,
        );

        await createSellOrderTradeRelation(
          sellOrderDetails,
          ladderDetails,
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
          `${sellOrderData.order_stock_name} Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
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
          ladderDetails.lad_trading_mode,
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
          `${buyOrderData.order_stock_name} Buy Order Created. ${buyorderDetails.createOrderList[0].order_id}`,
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
      lad_default_buy_sell_quantity,
    } = req.body;
    const { id } = req.params;

    const ladderObject = {
      lad_step_size: convertToCurrency(lad_step_size),
      // lad_cash_needed: lad_cash_needed,
      lad_num_of_steps_above: lad_num_of_steps_above,
      lad_num_of_steps_below: lad_num_of_steps_below,
      lad_default_buy_sell_quantity: lad_default_buy_sell_quantity,
    };

    const ladder = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        lad_user_id: id,
      },
    });
    let currentPrice = null;
    if (tradingMode == "REAL") {
      const user = { broker: "AngelOne", userId: id };
      const traTradingService = new TradingService(user);
      const ltp_data = await traTradingService.getLatestPrice(
        ladder.lad_ticker_id
      );
      currentPrice = ltp_data.ltp;
    }
    else if (tradingMode == "REALTIME-PAPER") {
      const tickerDetails = { tickerId: ladder.lad_ticker_id, ticker: ladder.lad_ticker, exchange: ladder.lad_exchange }
      currentPrice = await getLatestStockPrice(tickerDetails);
    }
    else if (tradingMode == "SIMULATION-PAPER") {
      currentPrice = await getUserSimulatedPrice(ladder.lad_ticker_id, id);
    }

    const currentFutureStockToBuy = convertToUnits(ladder.future_stock_to_buy);
    const currentStockOwn = convertToUnits(ladder.lad_current_quantity);
    const averagePurchasePrice =
      (convertToCurrency(ladder.lad_initial_buy_price) -
        ((currentStockOwn - convertToUnits(ladder.lad_initial_buy_quantity)) *
          convertToCurrency(lad_step_size)) /
          convertToUnits(lad_default_buy_sell_quantity)) /
      2;
    const cashNeededForCurrentOrder =
      averagePurchasePrice * convertToUnits(currentFutureStockToBuy);
    ladderObject.lad_cash_needed = cashNeededForCurrentOrder;

    // ladderObject.lad_last_trade_order_price = currentPrice;

    const ladderUpdate = await modifyLadder(lad_id, id, ladderObject);

    if (ladderUpdate) {
      const previousOrders = await dd_orders.findAll({
        where: {
          order_user_id: id,
          order_ladder_id: lad_id,
          order_status: "OPEN",
          order_follow_up: "Buy&Sell",
          isDeletedOrders: false,
        },
        raw: true,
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

      const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, {
        raw: true,
      });

      const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
        lad_id
      );
      const ladderStepSize = await fetchLadderStepSize(lad_id);
      const ladderQuantity = await fetchLadderQuantity(lad_id);

      const lad_last_trade_order_price =
        ladderDetails.lad_last_trade_order_price;

      const lastExecutedOrder = await dd_orders.findOne({
        where: {
          order_ladder_id: ladderDetails.lad_id,
          order_status: "CLOSED",
          isDeletedOrders: false,
        },
        raw: true,
        order: [["createdAt", "DESC"]],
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
        previous_ladder_order_id: null,
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };

      const sellOrderData = {
        ...orderBaseData,
        order_type: "SELL",
        order_units: -ladderDefaultBuySellQty,
        order_open_price:
          convertToCurrency(currentPrice) + convertToCurrency(ladderStepSize),
      };
      const buyOrderData = {
        ...orderBaseData,
        order_type: "BUY",
        order_units: ladderDefaultBuySellQty,
        order_open_price:
          convertToCurrency(currentPrice) - convertToCurrency(ladderStepSize),
      };

      const previousTradeId = await findPreviousTradeId(
        ladderDetails.lad_id,
        id,
        res
      );
      if (tradingMode == "REAL") {
        let { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
          cashHoldingOrder(
            convertToCurrency(ladderDetails.lad_cash_needed),
            convertToCurrency(ladderDetails.lad_initial_buy_price)
          );
        let buyHoldingOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: ladderDetails.lad_name,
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
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
        };

        await modifyRealCashHoldingOrder(buyHoldingOrderObject);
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
            `${sellOrderPlaced.createOrderList[0].order_stock_name} Sell Order Created. ${sellOrderPlaced.createOrderList[0].order_id}`,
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
            `${buyOrderPlaced.createOrderList[0].order_stock_name} Buy Order Created. ${buyOrderPlaced.createOrderList[0].order_id}`,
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
            1,
            null,
            res
          );
          await successResponse(res, 201, "Ladder successfully updated");
        }
      } else {
        const sellOrderDetails = await createOrder(
          sellOrderData,
          ladderDetails.lad_trading_mode,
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
          `${sellOrderData.order_stock_name} Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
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
          ladderDetails.lad_trading_mode,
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
          `${buyOrderData.order_stock_name} Buy Order Created. ${buyorderDetails.createOrderList[0].order_id}`,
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
    const {
      lad_id,
      lad_target_price,
      lad_step_size,
      lad_default_buy_sell_quantity,
      lad_cash_needed,
      stock_to_be_bought,
      lad_num_of_steps_above,
      lad_num_of_steps_below,
    } = req.body;
    const { userId } = req;
    const id = userId;

    const ladder = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        lad_user_id: id,
      },
    });

    const account_details = await dd_user_account_details.findOne({
      where: {
        account_user_id: id,
        account_trading_mode: ladder.lad_trading_mode,
        isAccountDetailsDeleted: false,
      },
    });

    if (stock_to_be_bought == 0) {
      throw new BadRequestError(
        "Stock to be bought must not be 0, please adjust your target price properly."
      );
    }

    let currentPrice = null;
    if (ladder.lad_trading_mode == "REAL") {
      const user = { broker: "AngelOne", userId: id };
      const traTradingService = new TradingService(user);
      const ltp_data = await traTradingService.getLatestPrice(ladder.lad_ticker_id);
      currentPrice = ltp_data.ltp;
      if (stock_to_be_bought > 0) {
        const newCash = convertToUnits(stock_to_be_bought) * convertToCurrency(currentPrice);
        if (newCash > account_details.account_unallocated_cash) {
          throw new BadRequestError("Cash Added should be smaller than Unallocated cash");
        }
      }
    } else {
      const tickerData = { tickerId: ladder.lad_ticker_id }
      currentPrice = await getCurrentPriceBasedOnTradingMode(ladder.lad_trading_mode, tickerData, id);
      if (stock_to_be_bought > 0) {
        const newCash =
          convertToUnits(stock_to_be_bought) * convertToCurrency(currentPrice);
        if (newCash > account_details.account_unallocated_cash) {
          throw new BadRequestError(
            "Cash Added should be smaller than Unallocated cash"
          );
        }
      }
    }

    const ladderObject = {
      lad_target_price: parseFloat(lad_target_price),
      lad_step_size: parseFloat(lad_step_size),
      lad_default_buy_sell_quantity: lad_default_buy_sell_quantity,
      // lad_cash_needed: parseFloat(lad_cash_needed),
      lad_num_of_steps_above: lad_num_of_steps_above,
      lad_num_of_steps_below: lad_num_of_steps_below,
    };

    const currentFutureStockToBuy = convertToUnits(ladder.future_stock_to_buy);
    const currentStockOwn = convertToUnits(ladder.lad_current_quantity);
    const averagePurchasePrice =
      (convertToCurrency(ladder.lad_initial_buy_price) -
        ((currentStockOwn - convertToUnits(ladder.lad_initial_buy_quantity)) *
          convertToCurrency(lad_step_size)) /
          convertToUnits(lad_default_buy_sell_quantity)) /
      2;

    const cashNeededForCurrentOrder =
      averagePurchasePrice * convertToUnits(currentFutureStockToBuy);
    ladderObject.lad_cash_needed = cashNeededForCurrentOrder;

    const ladderUpdate = await modifyLadder(lad_id, id, ladderObject, res);

    await create_user_activity(
      `Ladder (${lad_id}) updated parameters for update target price are:\nlad_target_price: ${lad_target_price}\nlad_step_size: ${lad_step_size}\nlad_default_buy_sell_quantity: ${lad_default_buy_sell_quantity}\nlad_cash_needed: ${lad_cash_needed}\nlad_num_of_steps_above: ${lad_num_of_steps_above}\nlad_num_of_steps_below: ${lad_num_of_steps_below}`,
      id,
      lad_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    if (ladderUpdate) {
      const ladderDetails = await dd_ladders_implementation.findOne({
        where: {
          lad_id: lad_id,
          lad_user_id: id,
        },
      });

      console.log("currentPrice++", currentPrice);

      // Cancel both the buy sell order
      const previousOrders = await dd_orders.findAll({
        where: {
          order_user_id: id,
          order_ladder_id: lad_id,
          order_status: "OPEN",
          order_follow_up: "Buy&Sell",
          isDeletedOrders: false,
        },
        raw: true,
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

      if (ladderDetails.lad_trading_mode == "REAL") {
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
        const newCash =
          convertToUnits(stock_to_be_bought) * convertToCurrency(currentPrice);
        await dd_user_account_details.decrement(
          {
            account_unallocated_cash: newCash,
            account_cash_for_new_ladders: newCash,
          },
          {
            where: {
              account_user_id: id,
              isAccountDetailsDeleted: false,
              account_trading_mode: ladderDetails.lad_trading_mode,
            },
          }
        );

        const lastExecutedOrder = await dd_orders.findOne({
          where: {
            order_ladder_id: ladderDetails.lad_id,
            order_status: "CLOSED",
            isDeletedOrders: false,
          },
          raw: true,
          order: [["createdAt", "DESC"]],
        });

        console.log(
          "lastExecutedOrder.cumulative_executed_orders order_id",
          lastExecutedOrder.order_id,
          lastExecutedOrder.cumulative_executed_orders
        );

        const ladder = await dd_ladders_implementation.findByPk(lad_id, {
          raw: true,
        });

        if (ladderDetails.lad_trading_mode === "REAL") {
          let { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
            cashHoldingOrder(
              convertToCurrency(ladder.lad_cash_needed),
              convertToCurrency(ladder.lad_initial_buy_price)
            );
          let buyHoldingOrderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: ladder.lad_name,
            order_user_id: id,
            order_position_id: lastExecutedOrder.order_position_id,
            order_ladder_id: lastExecutedOrder.order_ladder_id,
            order_automated: 1,
            order_open_price: actualLowerBuyOrderPrice,
            order_trading_mode: lastExecutedOrder.order_trading_mode,
            order_units: unitsToBuyAtLowerPrice,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: lastExecutedOrder.order_exchange,
            order_ticker_id: lastExecutedOrder.order_ticker_id,
            order_stock_name: lastExecutedOrder.order_stock_name,
            previous_ladder_order_id: null,
            order_follow_up: "Cash_holding_order",
            cumulative_executed_orders:
              lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
          };

          await modifyRealCashHoldingOrder(buyHoldingOrderObject);
        }

        const buyOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_user_id: id,
          order_position_id: ladderDetails.lad_position_id,
          order_automated: true,
          order_open_price: currentPrice,
          order_trading_mode: ladderDetails.lad_trading_mode,
          order_units: stock_to_be_bought,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: ladderDetails.lad_exchange,
          order_ticker_id: ladderDetails.lad_ticker_id,
          order_stock_name: ladderDetails.lad_ticker,
          order_ladder_id: ladderDetails.lad_id,
          order_follow_up: "FomoBuyOrder",
          previous_ladder_order_id: null,
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
        };
        const previousTradeId = await findPreviousTradeId(
          ladderDetails.lad_id,
          id,
          res
        );
        let orderObject;
        if (ladderDetails.lad_trading_mode === "REAL") {
          const options = { orderType: "MARKET" };
          orderObject = await createRealTradingOrder(buyOrderObject, options);
          await createBuyOrderTradeRelation(
            orderObject,
            ladderDetails,
            previousTradeId,
            res
          );

          let jsonData = {};
          let type = `Open Order`;
          jsonData.sell_entry = convertToCurrency(
            orderObject.createOrderList[0].order_open_price
          );
          jsonData.sellQuantity = convertToUnits(buyOrderObject.order_units);
          await create_user_activity(
            `${buyOrderObject.order_stock_name} Buy Order Created. ${orderObject.createOrderList[0].order_id}`,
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
          orderObject = await createOrder(
            buyOrderObject,
            ladderDetails.lad_trading_mode,
          );
          await createBuyOrderTradeRelation(
            orderObject,
            ladderDetails,
            previousTradeId,
            res
          );
        }

        let jsonData = {};
        let type = `Open Order`;
        jsonData.sell_entry = convertToCurrency(
          orderObject.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(buyOrderObject.order_units);
        await create_user_activity(
          `${buyOrderObject.order_stock_name} Buy Order Created. ${orderObject.createOrderList[0].order_id}`,
          buyOrderObject.order_user_id,
          buyOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        const order = {
          id: orderObject.createOrderList[0].order_id,
          units: buyOrderObject.order_units,
          price: buyOrderObject.order_open_price,
          productType: "LIMIT",
          orderType: buyOrderObject.order_type,
          tickerId: buyOrderObject.order_ticker_id,
          userId: buyOrderObject.order_user_id,
          tradingMode: ladderDetails.lad_trading_mode,
        };

        const brokerOrderDetails = await simulatedBroker(order);

        if (
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "BUY"
        ) {
          let type = `BUY Trade Execute`;
          let jsonData = {};

          jsonData.trade_exe_price = convertToCurrency(
            brokerOrderDetails.executedPrice
          );
          jsonData.ticketNumber = order.tickerId;
          jsonData.buyQuantity = order.units;
          const orderDetails = await dd_orders.findByPk(
            orderObject.createOrderList[0].order_id,
            {
              raw: true,
            }
          );

          await create_user_activity(
            `${orderDetails.order_stock_name} BUY Order Executed.`,
            order.userId,
            lad_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          const cashGain = await calculateCashGain(
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice
          );

          await create_user_activity(
            `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const currentFutureStockToBuy =
            await calculateFutureStockToBuyAndUpdate(
              order.price,
              ladderDetails.lad_default_buy_sell_quantity,
              ladderDetails.lad_step_size,
              order.units,
              orderDetails.order_ladder_id,
              false
            );

          await create_user_activity(
            `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const cashNeededForCurrentOrder =
            await calculateNewCashNeededForCurrentOrder(
              orderDetails,
              currentFutureStockToBuy,
              false,
              brokerOrderDetails.executedUnits
            );

          await create_user_activity(
            `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const extraCashGenerated = 0;

          await create_user_activity(
            `Extra cash generated for order ${order.id} : ${convertToCurrency(
              extraCashGenerated
            ).toFixed(2)}.`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          await updateOrdersTradeStatusParameters(
            orderDetails.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            "BUY",
            brokerOrderDetails.executedPrice,
            res
          );
          await updateOrdersTradePerformanceParameters(
            orderDetails.order_id,
            null,
            res
          );
          const orderTradeData = await updateOrdersTradeRelationParameters(
            orderDetails.order_id,
            null,
            orderDetails.order_ladder_id,
            null,
            res
          );

          await updateOrderStatusParameters(
            orderDetails.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            brokerOrderDetails.executedPrice,
            orderDetails.order_lad_current_quantity,
            orderTradeData.trade_total_units, //unsettedUnits
            orderTradeData.ot_order_closed_units,
            orderTradeData.ot_trade_units,
            res
          );
          await updateNumberOfTradesCountOfLadder(orderDetails.order_ladder_id);
          await updateOrderPerformanceParameters(
            orderDetails.order_id,
            null,
            extraCashGenerated,
            res
          );

          const createdTradeDetails = await createTrade(
            orderDetails.order_id,
            cashGain,
            0,
            extraCashGenerated,
            res
          );

          await create_user_activity(
            `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Trade created",
            2,
            null,
            res
          );

          const cashNeededForPreviousOrder =
            await calculateCashNeededForPreviousOrder(ladderDetails);
          const differenceInPrevAndCurrentcashNeededOfALadder =
            cashNeededForCurrentOrder - cashNeededForPreviousOrder;
          if (createdTradeDetails.status == true) {
            await updateLadderStatusParameters(
              createdTradeDetails.data.trade_ladder_id,
              cashGain,
              createdTradeDetails.data.trade_execution_price,
              createdTradeDetails.data.trade_total_units,
              true,
              orderDetails.order_open_price,
              cashNeededForCurrentOrder,
              res
            );

            await updateLadderRelationParameters(
              createdTradeDetails.data.trade_ladder_id,
              createdTradeDetails.data.trade_id,
              null,
              res
            );

            await updateLadderPerformanceParameters(
              orderDetails.order_ladder_id,
              extraCashGenerated,
              null,
              res
            );

            await updateLadderCalculatedParameters(
              orderDetails.order_ladder_id,
              cashGain,
              res
            );

            await updateOrdersTradeRelationParameters(
              orderDetails.order_id,
              createdTradeDetails.data.trade_id,
              null,
              null,
              res
            );
          }

          await updateLadderRecentOrderAndPrevNextParameters(
            orderDetails.order_ladder_id,
            orderDetails.order_id
          );

          const positionDetails = await createOrUpdatePosition(
            cashGain,
            brokerOrderDetails.executedUnits,
            0,
            extraCashGenerated,
            orderDetails,
            cashGain,
            res
          );

          await updateAccountPerformanceParameters(
            orderDetails,
            0,
            extraCashGenerated
          );

          await updateAccountCalculatedValuesParameters(
            orderDetails,
            cashGain,
            differenceInPrevAndCurrentcashNeededOfALadder
          );
          if (createdTradeDetails.status == true) {
            await updateTradeRelationParameters(
              createdTradeDetails.data.trade_id,
              positionDetails.postn_id,
              res
            );
          }

          const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
            orderDetails.order_ladder_id
          );

          await create_user_activity(
            `Fetching defaultBuySellQuantity of ladder ${orderDetails.order_ladder_id} : ${ladderDefaultBuySellQty}`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const ladderStepSize = await fetchLadderStepSize(
            orderDetails.order_ladder_id
          );

          await create_user_activity(
            `Fetching step size of ladder ${orderDetails.order_ladder_id} : ${ladderStepSize}`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const newOpenOrderDetails = {
            sellPrice:
              convertToCurrency(ladderStepSize) +
              convertToCurrency(orderDetails.order_open_price),
            buyPrice:
              convertToCurrency(orderDetails.order_open_price) -
              convertToCurrency(ladderStepSize),
            buyQty: convertToUnits(ladderDefaultBuySellQty),
            sellQty: convertToUnits(ladderDefaultBuySellQty),
          };

          await create_user_activity(
            `Validating new limit orders: \nBuy Price: ${newOpenOrderDetails.buyPrice} and Buy Quantity: ${newOpenOrderDetails.buyQty}, \nSell Price: ${newOpenOrderDetails.sellPrice} and Sell Quantity: ${newOpenOrderDetails.sellQty}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const orderValidationDetails = await handleLimitOrdersValidations(
            orderDetails.order_id,
            orderDetails.order_user_id,
            newOpenOrderDetails.buyPrice,
            newOpenOrderDetails.buyQty,
            newOpenOrderDetails.sellPrice,
            newOpenOrderDetails.sellQty,
            res
          );

          await handleLimitOrders(
            orderDetails.order_id,
            orderDetails.order_user_id,
            createdTradeDetails.data.trade_id,
            newOpenOrderDetails.buyPrice,
            newOpenOrderDetails.buyQty,
            newOpenOrderDetails.sellPrice,
            newOpenOrderDetails.sellQty,
            orderValidationDetails.tradesToSettle,
            res
          );
        }
      } else if (stock_to_be_bought < 0) {
        const newCash =
          convertToUnits(stock_to_be_bought) * convertToCurrency(currentPrice);
        await dd_user_account_details.increment(
          {
            account_unallocated_cash: -convertToCurrency(newCash),
            account_cash_for_new_ladders: -convertToCurrency(newCash),
          },
          {
            where: {
              account_user_id: id,
              isAccountDetailsDeleted: false,
              account_trading_mode: ladderDetails.lad_trading_mode,
            },
          }
        );
        const lastExecutedOrder = await dd_orders.findOne({
          where: {
            order_ladder_id: ladderDetails.lad_id,
            order_status: "CLOSED",
            isDeletedOrders: false,
          },
          raw: true,
          order: [["createdAt", "DESC"]],
        });

        console.log(
          "lastExecutedOrder.cumulative_executed_orders order_id",
          lastExecutedOrder.order_id,
          lastExecutedOrder.cumulative_executed_orders
        );

        const ladder = await dd_ladders_implementation.findByPk(lad_id, {
          raw: true,
        });
        if (ladderDetails.lad_trading_mode === "REAL") {
          let { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
            cashHoldingOrder(
              convertToCurrency(ladder.lad_cash_needed),
              convertToCurrency(ladder.lad_initial_buy_price)
            );
          let buyHoldingOrderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: ladder.lad_name,
            order_user_id: id,
            order_position_id: lastExecutedOrder.order_position_id,
            order_ladder_id: lastExecutedOrder.order_ladder_id,
            order_automated: 1,
            order_open_price: actualLowerBuyOrderPrice,
            order_trading_mode: lastExecutedOrder.order_trading_mode,
            order_units: unitsToBuyAtLowerPrice,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: lastExecutedOrder.order_exchange,
            order_ticker_id: lastExecutedOrder.order_ticker_id,
            order_stock_name: lastExecutedOrder.order_stock_name,
            previous_ladder_order_id: null,
            order_follow_up: "Cash_holding_order",
            cumulative_executed_orders:
              lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
          };
          await modifyRealCashHoldingOrder(buyHoldingOrderObject);
        }

        const sellOrderObject = {
          order_type: "SELL",
          order_status: "OPEN",
          order_user_id: id,
          order_position_id: ladderDetails.lad_position_id,
          order_automated: true,
          order_open_price: currentPrice,
          order_trading_mode: ladderDetails.lad_trading_mode,
          order_units: stock_to_be_bought,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: ladderDetails.lad_exchange,
          order_ticker_id: ladderDetails.lad_ticker_id,
          order_stock_name: ladderDetails.lad_ticker,
          order_ladder_id: ladderDetails.lad_id,
          order_follow_up: "FomoSellOrder",
          previous_ladder_order_id: null,
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
        };

        const previousTradeId = await findPreviousTradeId(
          ladderDetails.lad_id,
          id,
          res
        );

        let sellOrderDetails;
        if (ladderDetails.lad_trading_mode === "REAL") {
          const options = { orderType: "MARKET" };
          sellOrderDetails = await createRealTradingOrder(
            sellOrderObject,
            options
          );
          await createSellOrderTradeRelation(
            sellOrderDetails,
            ladderDetails,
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
            ladderDetails.lad_trading_mode,
          );
          await createSellOrderTradeRelation(
            sellOrderDetails,
            ladderDetails,
            previousTradeId,
            res
          );
        }

        let type = `Open Order`;
        let jsonData = {};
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
        const order = {
          id: sellOrderDetails.createOrderList[0].order_id,
          units: sellOrderObject.order_units,
          price: sellOrderObject.order_open_price,
          productType: "LIMIT",
          orderType: sellOrderObject.order_type,
          tickerId: sellOrderObject.order_ticker_id,
          userId: sellOrderObject.order_user_id,
          tradingMode: ladderDetails.lad_trading_mode,
        };

        const brokerOrderDetails = await simulatedBroker(order);

        if (
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "SELL"
        ) {
          let type = `SELL Trade Execute`;
          let jsonData = {};

          jsonData.trade_exe_price = convertToCurrency(
            brokerOrderDetails.executedPrice
          );
          jsonData.ticketNumber = order.tickerId;
          jsonData.buyQuantity = order.units;
          jsonData.level = 1;
          const orderDetails = await dd_orders.findByPk(
            sellOrderDetails.createOrderList[0].order_id,
            {
              raw: true,
            }
          );
          await create_user_activity(
            `${orderDetails.order_stock_name} Sell Order Executed.`,
            order.userId,
            lad_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          const cashGain = await calculateCashGain(
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice
          );

          await create_user_activity(
            `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const currentFutureStockToBuy =
            await calculateFutureStockToBuyAndUpdate(
              order.price,
              ladderDetails.lad_default_buy_sell_quantity,
              ladderDetails.lad_step_size,
              order.units,
              orderDetails.order_ladder_id
            );

          await create_user_activity(
            `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const cashNeededForCurrentOrder =
            await calculateNewCashNeededForCurrentOrder(
              orderDetails,
              currentFutureStockToBuy,
              false,
              brokerOrderDetails.executedUnits
            );

          await create_user_activity(
            `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const extraCashGenerated = 0;

          await create_user_activity(
            `Extra cash generated for order ${order.id} : ${extraCashGenerated}.`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const { totalRealizedProfit, totalUnsoldStockCashGain } =
            await calculateRealizedProfitAndUnsoldStocksCashGain(
              brokerOrderDetails.executedUnits,
              brokerOrderDetails.executedPrice,
              orderDetails.order_ladder_id,
              extraCashGenerated,
              res
            );

          await updateOrderTradesParameters(
            orderDetails.order_id,
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice
          );

          await updateOrdersTradePerformanceParameters(
            orderDetails.order_id,
            totalRealizedProfit,
            res
          );
          const orderTradeData = await updateOrdersTradeRelationParameters(
            orderDetails.order_id,
            null,
            orderDetails.order_ladder_id,
            null,
            res
          );

          await updateOrderStatusParameters(
            orderDetails.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            brokerOrderDetails.executedPrice,
            orderDetails.order_lad_current_quantity,
            orderTradeData.trade_total_units, //total trade units
            orderTradeData.ot_order_closed_units,
            orderTradeData.ot_trade_units,
            res
          );
          await updateNumberOfTradesCountOfLadder(orderDetails.order_ladder_id);
          await updateOrderPerformanceParameters(
            orderDetails.order_id,
            totalRealizedProfit,
            extraCashGenerated,
            res
          );

          const previousTradeId = await findPreviousTradeId(
            orderDetails.order_ladder_id,
            orderDetails.order_user_id,
            res
          );

          const cashNeededForPreviousOrder =
            await calculateCashNeededForPreviousOrder(ladderDetails);
          const differenceInPrevAndCurrentcashNeededOfALadder =
            cashNeededForCurrentOrder - cashNeededForPreviousOrder;

          await updateLadderStatusParameters(
            orderDetails.order_ladder_id,
            cashGain,
            brokerOrderDetails.executedPrice,
            orderDetails.order_units,
            true,
            orderDetails.order_open_price,
            cashNeededForCurrentOrder,
            res
          );

          await updateLadderRelationParameters(
            orderDetails.order_ladder_id,
            previousTradeId,
            null,
            res
          );

          await updateLadderPerformanceParameters(
            orderDetails.order_ladder_id,
            extraCashGenerated,
            totalRealizedProfit,
            res
          );

          await updateLadderCalculatedParameters(
            orderDetails.order_ladder_id,
            totalUnsoldStockCashGain,
            res
          );

          await updateOrdersTradeRelationParameters(
            orderDetails.order_id,
            previousTradeId,
            null,
            null,
            res
          );

          await updateLadderRecentOrderAndPrevNextParameters(
            orderDetails.order_ladder_id,
            orderDetails.order_id
          );

          const positionDetails = await createOrUpdatePosition(
            cashGain,
            brokerOrderDetails.executedUnits,
            totalRealizedProfit,
            extraCashGenerated,
            orderDetails,
            totalUnsoldStockCashGain,
            res
          );

          await updateAccountPerformanceParameters(
            orderDetails,
            totalRealizedProfit,
            extraCashGenerated
          );

          await updateAccountCalculatedValuesParameters(
            orderDetails,
            totalUnsoldStockCashGain,
            differenceInPrevAndCurrentcashNeededOfALadder
          );

          await updateTradeRelationParameters(
            previousTradeId,
            positionDetails.postn_id,
            res
          );

          const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
            orderDetails.order_ladder_id
          );

          await create_user_activity(
            `Fetching defaultBuySellQuantity of ladder ${orderDetails.order_ladder_id} : ${ladderDefaultBuySellQty}`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const ladderStepSize = await fetchLadderStepSize(
            orderDetails.order_ladder_id
          );

          await create_user_activity(
            `Fetching step size of ladder ${orderDetails.order_ladder_id} : ${ladderStepSize}`,
            order.userId,
            orderDetails.order_ladder_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const newOpenOrderDetails = {
            sellPrice:
              convertToCurrency(ladderStepSize) +
              convertToCurrency(orderDetails.order_open_price),
            buyPrice:
              convertToCurrency(orderDetails.order_open_price) -
              convertToCurrency(ladderStepSize),
            buyQty: convertToUnits(ladderDefaultBuySellQty),
            sellQty: convertToUnits(ladderDefaultBuySellQty),
          };

          await create_user_activity(
            `Validating new limit orders: \nBuy Price: ${newOpenOrderDetails.buyPrice} and Buy Quantity: ${newOpenOrderDetails.buyQty}, \nSell Price: ${newOpenOrderDetails.sellPrice} and Sell Quantity: ${newOpenOrderDetails.sellQty}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const orderValidationDetails = await handleLimitOrdersValidations(
            orderDetails.order_id,
            orderDetails.order_user_id,
            newOpenOrderDetails.buyPrice,
            newOpenOrderDetails.buyQty,
            newOpenOrderDetails.sellPrice,
            newOpenOrderDetails.sellQty,
            res
          );

          await handleLimitOrders(
            orderDetails.order_id,
            orderDetails.order_user_id,
            previousTradeId,
            newOpenOrderDetails.buyPrice,
            newOpenOrderDetails.buyQty,
            newOpenOrderDetails.sellPrice,
            newOpenOrderDetails.sellQty,
            orderValidationDetails.tradesToSettle,
            res
          );
        }
      }

      let type = "Ladder Update";
      let jsonData = {};
      jsonData.new_target_price = convertToCurrency(lad_target_price);
      jsonData.new_step_size = convertToCurrency(lad_step_size);
      jsonData.new_order_size = convertToUnits(lad_default_buy_sell_quantity);
      jsonData.new_cash_needed = convertToCurrency(cashNeededForCurrentOrder);
      jsonData.new_num_of_steps_above = lad_num_of_steps_above;
      jsonData.new_num_of_steps_below = lad_num_of_steps_below;

      await create_user_activity(
        `${ladderDetails.lad_ticker} ${ladderDetails.lad_name} Target Price Updated`,
        id,
        lad_id,
        jsonData,
        type,
        1,
        null,
        res
      );

      await successResponse(res, 201, "Ladder successfully updated");
    }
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
      new_number_of_steps_below,
    } = req.body;
    const { userId } = req;
    const id = userId;

    if (!id) {
      throw new BadRequestError("userId is required.")
    }

    const toLadderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: to_lad_id,
        lad_user_id: id,
      },
    });

    let currentPrice;
    if (toLadderDetails.lad_trading_mode == "REALTIME-PAPER") {
      const stockDetails = await dd_stock.findOne({ where: { ticker_id: toLadderDetails.lad_ticker_id }, raw: true });
      const tickerDetails = { tickerId: toLadderDetails.lad_ticker_id, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
      currentPrice = await getLatestStockPrice(tickerDetails);
    } else if (toLadderDetails.lad_trading_mode === "SIMULATION-PAPER") {
      currentPrice = await getUserSimulatedPrice(toLadderDetails.lad_ticker_id, toLadderDetails.lad_user_id);
    } else if (toLadderDetails.lad_trading_mode === "REAL") {
      const user = { broker: "AngelOne", userId: id };
      const traTradingService = new TradingService(user);
      const ladder = await dd_ladders_implementation.findOne({
        attributes: ["lad_ticker_id"],
        where: { lad_id: to_lad_id },
        raw: true,
      });
      const ltp_data = await traTradingService.getLatestPrice(
        ladder.lad_ticker_id
      );
      currentPrice = ltp_data.ltp;
    }

    const fromLadderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: from_lad_id,
        lad_user_id: id,
      },
    });

    if (toLadderDetails && fromLadderDetails) {
      const toLadderCashNeeded = toLadderDetails.lad_cash_needed;
      const fromLadderCashNeeded = fromLadderDetails.lad_cash_needed;

      if (
        convertToCurrency(new_cash_needed) <
        convertToCurrency(toLadderCashNeeded) +
          convertToCurrency(fromLadderCashNeeded)
      ) {
        if (sell_units) {
          throw new BadRequestError("New cash needed is less than sum of both ladder cash needed");
        } else {
          throw new BadRequestError("Sell Units required");
        }
      } else {
        const newInitialOrderUnits =
          convertToUnits(toLadderDetails.lad_initial_buy_quantity) +
          convertToUnits(fromLadderDetails.lad_initial_buy_quantity);

        const current_stock_to_buy =
          convertToUnits(toLadderDetails.future_stock_to_buy) +
          convertToUnits(fromLadderDetails.future_stock_to_buy);
        const currentStockOwn = convertToUnits(total_quantity);

        const averagePurchasePrice =
          (convertToCurrency(toLadderDetails.lad_initial_buy_price) -
            ((currentStockOwn - convertToUnits(newInitialOrderUnits)) *
              convertToCurrency(new_step_size)) /
              convertToUnits(new_order_size)) /
          2;

        const cashNeededForCurrentOrder =
          averagePurchasePrice * current_stock_to_buy;

        const ladderObject = {
          lad_current_quantity: convertToUnits(total_quantity),
          lad_cash_needed: convertToCurrency(cashNeededForCurrentOrder),
          lad_default_buy_sell_quantity: new_order_size,
          lad_initial_buy_quantity: newInitialOrderUnits,
          lad_step_size: convertToCurrency(new_step_size),
          future_stock_to_buy: convertToCurrency(current_stock_to_buy),
          lad_num_of_steps_above: new_number_of_steps_above,
          lad_num_of_steps_below: new_number_of_steps_below,
        };
        const old_lad_val_json = {
          lad_current_quantity: toLadderDetails.lad_current_quantity,
          lad_cash_needed: toLadderDetails.lad_cash_needed,
          lad_default_buy_sell_quantity:
            toLadderDetails.lad_default_buy_sell_quantity,
          lad_step_size: toLadderDetails.lad_step_size,
          lad_num_of_steps_above: toLadderDetails.lad_num_of_steps_above,
          lad_num_of_steps_below: toLadderDetails.lad_num_of_steps_below,
        };
        await create_user_activity(
          `Old values of ladder: ${to_lad_id}`,
          id,
          to_lad_id,
          old_lad_val_json,
          "Fetch & Update",
          3,
          null,
          res
        );
        await create_user_activity(
          `New values of ladder: ${to_lad_id}`,
          id,
          to_lad_id,
          ladderObject,
          "Fetch & Update",
          3,
          null,
          res
        );

        await modifyLadder(to_lad_id, id, ladderObject);
        const lad_inactivate_time = new Date();
        const ladderUpdate = await dd_ladders_implementation.update(
          {
            lad_status: "INACTIVE",
            lad_deleted: 1,
            lad_inactivate_time: lad_inactivate_time,
            lad_delete_time: lad_inactivate_time,
          },
          { where: { lad_id: from_lad_id } }
        );

        if (ladderUpdate) {
          let type = `Funds Move from Ladder`;
          let jsonData = {};

          jsonData.ladder_01 = toLadderDetails.lad_name;
          jsonData.ladder_02 = fromLadderDetails.lad_name;
          await create_user_activity(
            `Funds moved from ladder ${fromLadderDetails.lad_name} to ${toLadderDetails.lad_name}`,
            id,
            to_lad_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          const fromTradeDetails = await dd_trades.findAll({
            where: {
              trade_ladder_id: from_lad_id,
              trade_status: "UNSETTLED",
            },
          });

          await Promise.all(
            fromTradeDetails.map(async (trade, index) => {
              await dd_trades.update(
                {
                  trade_ladder_id: to_lad_id,
                  trade_ladder_name: toLadderDetails.lad_name,
                },
                {
                  where: {
                    trade_ladder_id: from_lad_id,
                    trade_status: "UNSETTLED",
                  },
                  raw: true,
                }
              );
            })
          );

          const toTradeDetails = await dd_trades.findAll({
            where: {
              trade_ladder_id: to_lad_id,
              trade_status: "UNSETTLED",
            },
          });

          async function updateTradDetails(currId, tradeId) {
            await dd_trades.update(
              { trade_previous_trade_id: currId },
              {
                where: {
                  trade_ladder_id: to_lad_id,
                  trade_id: tradeId,
                  trade_status: "UNSETTLED",
                },
                raw: true,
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
                  trade_ladder_id: to_lad_id,
                  trade_status: "UNSETTLED",
                },
                raw: true,
              }
            );
            currTradeId = tradeDetail.trade_id;
          }

          const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
            to_lad_id
          );

          await create_user_activity(
            `Fetching defaultBuySellQuantity of ladder ${to_lad_id} : ${ladderDefaultBuySellQty}`,
            id,
            to_lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const ladderStepSize = await fetchLadderStepSize(to_lad_id);

          await create_user_activity(
            `Fetching step size of ladder ${to_lad_id} : ${ladderStepSize}`,
            id,
            to_lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const sellPrice =
            convertToCurrency(ladderStepSize) + convertToCurrency(currentPrice);
          const sellQty = -convertToUnits(ladderDefaultBuySellQty);
          const buyPrice =
            convertToCurrency(currentPrice) - convertToCurrency(ladderStepSize);
          const buyQty = convertToUnits(ladderDefaultBuySellQty);

          await create_user_activity(
            `Validating new limit order: \nBuy Price: ${buyPrice} and Buy Quantity: ${buyQty}, \nSell Price: ${sellPrice} and Sell Quantity: ${sellQty}`,
            id,
            toLadderDetails.lad_id,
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
                { order_ladder_id: from_lad_id },
              ],
            },
            raw: true,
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
              isDeletedOrders: false,
            },
            raw: true,
            order: [["createdAt", "DESC"]],
          });

          const sellOrderObject = {
            order_type: "SELL",
            order_status: "OPEN",
            order_ladder_name: toLadderDetails.lad_name,
            order_user_id: id,
            order_position_id: toLadderDetails.lad_position_id,
            order_ladder_id: toLadderDetails.lad_id,
            order_automated: 1,
            order_open_price: sellPrice,
            order_trading_mode: toLadderDetails.lad_trading_mode,
            order_units: sellQty,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: toLadderDetails.lad_exchange,
            order_ticker_id: toLadderDetails.lad_ticker_id,
            order_stock_name: toLadderDetails.lad_ticker,
            previous_ladder_order_id: toLadderDetails.lad_recent_order_id,
            cumulative_executed_orders:
              lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
          };

          let sellOrderDetails = [];
          if (toLadderDetails.lad_trading_mode == "REAL") {
            let { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
              cashHoldingOrder(
                convertToCurrency(toLadderDetails.lad_cash_needed),
                convertToCurrency(toLadderDetails.lad_initial_buy_price)
              );
            let buyHoldingOrderObject = {
              order_type: "BUY",
              order_status: "OPEN",
              order_ladder_name: toLadderDetails.lad_name,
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
              cumulative_executed_orders:
                lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
              order_lad_unsold_stocks_cash_gain: 0.0,
              order_settled_trade_units: 0,
              order_unsettled_trade_units: 0,
            };

            await modifyRealCashHoldingOrder(buyHoldingOrderObject);
            sellOrderDetails = await createRealTradingOrder(sellOrderObject);
          } else {
            sellOrderDetails = await createOrder(
              sellOrderObject,
              sellOrderObject.order_trading_mode,
            );
          }

          const previousTradeId = await findPreviousTradeId(
            toLadderDetails.lad_id,
            id,
            res
          );

          await createSellOrderTradeRelation(
            sellOrderDetails,
            toLadderDetails,
            previousTradeId,
            res
          );
          await create_user_activity(
            `Fetching previous trade_id: ${previousTradeId}`,
            id,
            to_lad_id,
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
            `${sellOrderObject.order_stock_name} Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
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
            order_ladder_name: toLadderDetails.lad_name,
            order_user_id: id,
            order_position_id: toLadderDetails.lad_position_id,
            order_ladder_id: toLadderDetails.lad_id,
            order_automated: 1,
            order_open_price: buyPrice,
            order_trading_mode: toLadderDetails.lad_trading_mode,
            order_units: buyQty,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: toLadderDetails.lad_exchange,
            order_ticker_id: toLadderDetails.lad_ticker_id,
            order_stock_name: toLadderDetails.lad_ticker,
            previous_ladder_order_id: toLadderDetails.lad_recent_order_id,
            cumulative_executed_orders:
              lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
          };

          let buyOrderDetails = [];
          if (toLadderDetails.lad_trading_mode == "REAL") {
            buyOrderDetails = await createRealTradingOrder(buyOrderObject);
          } else {
            buyOrderDetails = await createOrder(
              buyOrderObject,
              buyOrderObject.order_trading_mode,
            );
          }

          await createBuyOrderTradeRelation(
            buyOrderDetails,
            toLadderDetails,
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
            `${buyOrderObject.order_stock_name} Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
            buyOrderObject.order_user_id,
            buyOrderObject.order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          await create_user_activity(
            `Funds moved from ladder: ${fromLadderDetails.lad_id} to ladder: ${toLadderDetails.lad_id}.`,
            id,
            toLadderDetails.lad_id,
            {},
            "Ladder Update",
            2,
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
      }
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
        lad_user_id: id,
      },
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
          "broker_gtt_id",
        ],
        where: {
          order_ladder_id: lad_id,
          order_status: "OPEN",
          isDeletedOrders: false,
        },
        raw: true,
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
          lad_inactivate_time: lad_inactivate_time,
        },
        {
          where: {
            lad_id: lad_id,
            lad_user_id: id,
          },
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
          ),
        },
        {
          where: {
            account_user_id: id,
            isAccountDetailsDeleted: false,
            account_trading_mode: tradingMode,
          },
        }
      );

      let type = `Make cash empty`;
      let jsonData = {};

      jsonData.ticketNumber = ladderDetails.lad_ticker_id;
      jsonData.ladderName = ladderDetails.lad_name;
      await create_user_activity(
        `${ladderDetails.lad_ticker} Ladder cash empty successful.`,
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
        lad_user_id: id,
      },
    });
    if (!ladderDetails) {
      return res.status(400).json({
        status: false,
        message: "Ladder not found",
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
      raw: true,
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
      lad_step_size: ladderDetails.lad_step_size,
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

    const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, { raw: true });

    const tickerData = { tickerId: ladderDetails.lad_ticker_id }
    const market_price = await getCurrentPriceBasedOnTradingMode(ladderDetails.lad_trading_mode, tickerData, ladderDetails.lad_user_id);

    if (ladderDetails.lad_current_quantity == 0) {
      await dd_orders.update(
        { order_status: "CANCELED" },
        {
          where: {
            order_status: "OPEN",
            order_ladder_id: lad_id,
            isDeletedOrders: false,
          },
        }
      );
      const lad_inactivate_time = new Date();
      await dd_ladders_implementation.update(
        {
          lad_status: "INACTIVE",
          lad_deleted: 1,
          lad_inactivate_time: lad_inactivate_time,
          lad_delete_time: lad_inactivate_time,
        },
        { where: { lad_id: ladderDetails.lad_id } }
      );

      // await decrementLadderCount(ladderDetails.lad_ticker_id);

      const ladderParameters = calculateLadderParameters(
        ladderDetails,
        market_price
      );

      const recentRun = await dd_recent_run.findOne({
        where: {
          user_id: ladderDetails.lad_user_id,
          trading_mode: ladderDetails.lad_trading_mode,
        },
      });

      const newLadderName = await createLadderName(
        ladderDetails.lad_user_id,
        ladderDetails.lad_ticker_id
      );
      await dd_ladders_implementation.create({
        lad_user_id: ladderDetails.lad_user_id,
        lad_ticker: ladderDetails.lad_ticker,
        lad_name: newLadderName,
        lad_status: "INACTIVE",
        lad_cash_left: 0,
        lad_minimum_price: 0,
        lad_cash_gain: 0,
        lad_ticker_id: ladderDetails.lad_ticker_id,
        lad_exchange: ladderDetails.lad_exchange,
        lad_trading_mode: ladderDetails.lad_trading_mode,
        lad_cash_allocated: ladderParameters.actualCashAllocated,
        lad_initial_buy_quantity: ladderParameters.initialBuyQuantity,
        lad_default_buy_sell_quantity: ladderParameters.orderSize,
        lad_target_price: ladderParameters.targetPrice,
        lad_num_of_steps_above: ladderParameters.calculatedStepsAbove,
        lad_num_of_steps_below: ladderParameters.numberOfStepsBelow,
        lad_cash_needed: ladderParameters.cashNeeded,
        lad_initial_buy_price: ladderParameters.initialBuyPrice,
        lad_current_quantity: 0,
        lad_step_size: ladderParameters.stepSize,
        target_price_multiplier: ladderParameters.targetPriceMultiplier,
        continue_trading_after_hitting_target_price:
          ladderDetails.continue_trading_after_hitting_target_price,
        lad_cash_assigned: ladderParameters.cashAssigned,
        recent_run: recentRun?.dataValues?.recent_run_id,
        lad_inactivate_time: lad_inactivate_time,
      });

      return successResponse(res, 200, "ladder successfully reset.");
    }

    const sellOrderObject = {
      order_type: "SELL",
      order_status: "OPEN",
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
      previous_ladder_order_id: ladderDetails.lad_recent_order_id,
    };

    await dd_orders.update(
      { order_status: "CANCELED" },
      {
        where: {
          order_status: "OPEN",
          order_ladder_id: lad_id,
          isDeletedOrders: false,
        },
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
      `${sellOrderObject.order_stock_name} Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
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
      tradingMode: ladderDetails.lad_trading_mode,
    };

    const brokerOrderDetails = await simulatedBroker(order);

    if (brokerOrderDetails.status == "Executed") {
      await dd_orders.update(
        { order_status: "CLOSED" },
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
                trade_settled_trade_units: trade.trade_unsettled_trade_units,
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
            isDeletedPosition: false,
          },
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
          lad_delete_time: lad_inactivate_time,
        },
        { where: { lad_id: ladderDetails.lad_id } }
      );

      // await decrementLadderCount(ladderDetails.lad_ticker_id);

      const newUnallocatedCash =
        convertToCurrency(sellOrderObject.order_open_price) *
          convertToUnits(ladderDetails.lad_current_quantity) +
        convertToCurrency(ladderDetails.lad_cash_needed);
      const userAccountDetails = await dd_user_account_details.findOne({
        attributes: ["account_unallocated_cash"],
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
      await dd_user_account_details.update(
        { account_unallocated_cash: newLadderCashNeeded },
        {
          where: {
            account_user_id: ladderDetails.lad_user_id,
            isAccountDetailsDeleted: false,
            account_trading_mode: ladderDetails.lad_trading_mode,
          },
        }
      );

      // console.log("unallocatedCash + ladderDetails.lad_cash_needed", newUnallocatedCash);

      // ladderDetails
      const ladderParameters = calculateLadderParameters(
        ladderDetails,
        market_price
      );

      const recentRun = await dd_recent_run.findOne({
        where: {
          user_id: ladderDetails.lad_user_id,
          trading_mode: ladderDetails.lad_trading_mode,
        },
      });

      const newLadderName = await createLadderName(
        ladderDetails.lad_user_id,
        ladderDetails.lad_ticker_id
      );
      await dd_ladders_implementation.create({
        lad_user_id: ladderDetails.lad_user_id,
        lad_ticker: ladderDetails.lad_ticker,
        lad_name: newLadderName,
        lad_status: "INACTIVE",
        lad_cash_left: 0,
        lad_minimum_price: 0,
        lad_cash_gain: 0,
        lad_ticker_id: ladderDetails.lad_ticker_id,
        lad_exchange: ladderDetails.lad_exchange,
        lad_trading_mode: ladderDetails.lad_trading_mode,
        lad_cash_allocated: ladderParameters.actualCashAllocated,
        lad_initial_buy_quantity: ladderParameters.initialBuyQuantity,
        lad_default_buy_sell_quantity: ladderParameters.orderSize,
        lad_target_price: ladderParameters.targetPrice,
        lad_num_of_steps_above: ladderParameters.calculatedStepsAbove,
        lad_num_of_steps_below: ladderParameters.numberOfStepsBelow,
        lad_cash_needed: ladderParameters.cashNeeded,
        lad_initial_buy_price: ladderParameters.initialBuyPrice,
        lad_current_quantity: 0,
        lad_step_size: ladderParameters.stepSize,
        target_price_multiplier: ladderParameters.targetPriceMultiplier,
        continue_trading_after_hitting_target_price:
          ladderDetails.continue_trading_after_hitting_target_price,
        lad_cash_assigned: ladderParameters.cashAssigned,
        recent_run: recentRun?.dataValues?.recent_run_id,
        lad_inactivate_time: lad_inactivate_time,
      });

      return successResponse(res, 200, "ladder successfully reset.");
    }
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
};
