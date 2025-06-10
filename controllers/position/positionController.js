const { dd_positions } = require("../../models/position/positionModels");
const {
  successResponse,
  errorResponse,
  InternalServerError,
  NotFoundError,
} = require("../errorhandler/responseHandler");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const { getCurrentPrice } = require("../reuse/reusableMethods");
const { Op, where, Sequelize } = require("sequelize");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  dd_selected_stocks,
  dd_registrations,
} = require("../../util/associations");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const {
  getUnrealizedProfitRequiredParameterList,
  findPreviousTradeId,
  updateTradeRelationParameters,
} = require("../trade/tradeMethods");
const {
  updateLadderRecentOrderAndPrevNextParameters,
  updateOrderPerformanceParameters,
  updateOrderStatusParameters,
  updateNumberOfTradesCountOfLadder,
  createOrder,
  cancelRealOrder,
  cancelGTTRealOrder,
  cancelSimulatedOrder,
  createSellOrderTradeRelation,
  createSellOrderTradeRelationForClosePosition,
} = require("../order/orderMethods");

const {
  getPositionValueRequiredParameterList,
  createOrUpdatePosition,
  getMarketPrice,
  updatePositionParametersForClosePosition,
} = require("./positionMethods");
const nodemailer = require("../nodemailer");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { create_user_activity } = require("../activity/activityMethods");
const {
  calculateCashGain,
  calculateExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateCashNeededForCurrentOrder,
  calculateCashNeededForPreviousOrder,
  calculateNewExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGainForClosePosition,
  calculateFutureStockToBuyAndUpdate,
  calculateNewCashNeededForCurrentOrder,
} = require("../calculations/calculations");
const {
  updateOrderTradesParameters,
} = require("../orderTrade/orderUpdateMethods");
const {
  updateOrdersTradePerformanceParameters,
  updateOrdersTradeRelationParameters,
} = require("../orderTrade/orderTradeMethods");
const {
  updateLadderStatusParameters,
  updateLadderRelationParameters,
  updateLadderPerformanceParameters,
  updateLadderCalculatedParameters,
} = require("../ladder/ladderUpdateMethods");
const {
  updateAccountPerformanceParameters,
  updateAccountCalculatedValuesParameters,
  addLadderCashNeededInAccountUnallocatedCash,
} = require("../account/accountUpdateMethods");
const { removeOrderFromRedisOrderBook } = require("../order/orderBookRedis");
const BrokerageCalculator = require("../../broker/brokerageCalculation");
const {
  createRealTradingOrder,
} = require("../websocket/angelOneWebSocket/brokerWebSocketService");
const TradingService = require("../../broker/tradingService");

const fetchAllOpenPositions = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;

    const positionDetails = await dd_positions.findAll({
      where: {
        postn_user_id: userId,
        postn_position_status: "OPEN",
        postn_trading_mode: tradingMode,
        isDeletedPosition: false,
      },
      raw: true,
    });

    for (let position of positionDetails) {
      //find current price and store in order object
      const orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          order_position_id: position.postn_id,
          isDeletedOrders: false,
        },
        raw: true,
      });

      const activeOpenOrdersCount = await dd_orders.count({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          isDeletedOrders: false,
          order_position_id: position.postn_id,
        },
        raw: true,
      });

      position.number_of_orders = convertToCurrency(activeOpenOrdersCount || 0);
      let isNoFollowUp = true;
      for (let order of orderList) {
        if (order.order_follow_up == "Buy&Sell") {
          isNoFollowUp = false;
        } else if (order.order_ladder_id) {
          isNoFollowUp = false;
        }
      }
      if (isNoFollowUp) {
        position.order_follow_up = "NO_FOLLOW_UP";
      } else {
        position.order_follow_up = "Buy&Sell";
      }
      position.current_price = await getCurrentPrice(
        position.postn_ticker_id,
        userId,
        tradingMode
      );
    }

    return successResponse(res, 200, "Success", positionDetails);
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching Open All Positions."
      ),
      req.url
    );
  }
};

const fetchAllOpenPositionsPostMethod = async (req, res) => {
  try {
    const tickerName = req.body.ticker_name;
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    let positionDetails = {};
    if (tickerName == null) {
      positionDetails = await dd_positions.findAll({
        where: {
          postn_user_id: userId,
          postn_position_status: "OPEN",
          postn_trading_mode: tradingMode,
          isDeletedPosition: false,
        },
        raw: true,
      });
    } else {
      positionDetails = await dd_positions.findAll({
        where: {
          postn_user_id: userId,
          postn_position_status: "OPEN",
          postn_trading_mode: tradingMode,
          isDeletedPosition: false,
          postn_ticker: tickerName,
        },
        raw: true,
      });
    }
    for (let position of positionDetails) {
      //find current price and store in order object
      const orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          order_position_id: position.postn_id,
          isDeletedOrders: false,
        },
        raw: true,
      });

      const activeOpenOrdersCount = await dd_orders.count({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          isDeletedOrders: false,
          order_position_id: position.postn_id,
        },
        raw: true,
      });

      position.number_of_orders = convertToCurrency(activeOpenOrdersCount || 0);
      let isNoFollowUp = true;
      for (let order of orderList) {
        if (order.order_follow_up == "Buy&Sell") {
          isNoFollowUp = false;
        } else if (order.order_ladder_id) {
          isNoFollowUp = false;
        }
      }
      if (isNoFollowUp) {
        position.order_follow_up = "NO_FOLLOW_UP";
      } else {
        position.order_follow_up = "Buy&Sell";
      }
      position.current_price = await getCurrentPrice(
        position.postn_ticker_id,
        userId,
        tradingMode
      );
    }

    return successResponse(res, 200, "Success", positionDetails);
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching Open All Positions."
      ),
      req.url
    );
  }
};
const closePosition = async (req, res) => {
  try {
    console.log("In close position___");

    const userId = convertToUnits(req.params.id);
    const { postnId, productType, limitPrice } = req.body;
    let tickerName = null;
    let tickerId = null;
    // access order using positionId && close all the order based of postnId

    // Access laders using postn_Id of unsold stocks
    const laders = await dd_ladders_implementation.findAll({
      where: {
        lad_position_id: postnId,
        lad_deleted: 0,
        lad_current_quantity: { [Op.gt]: 0 },
        isDeleteLadImp: false,
      },
      order: [["createdAt", "ASC"]],
      raw: true,
    });

    // calculate total unsold stocks
    let ladderInfoAccordingToExchange = {};
    let openPrice = null;
    let exchanges = [];
    let stockName = null;
    let ladDefaultBuySellQuantity = null;

    const price = await getMarketPrice(laders[0]);

    if (laders) {
      console.log("laders___", laders);
      tickerName = laders[0].lad_ticker;
      tickerId = laders[0].lad_ticker_id;
      openPrice = productType === "LIMIT" ? limitPrice : price;
      ladDefaultBuySellQuantity = laders[0].lad_default_buy_sell_quantity;

      // maintaing total-unsold stock price according to exchange
      laders.map((lader) => {
        if (ladderInfoAccordingToExchange[lader.lad_exchange]) {
          ladderInfoAccordingToExchange[lader.lad_exchange].unsoldStockPrice +=
            lader.lad_current_quantity;
        } else {
          exchanges = [...exchanges, lader.lad_exchange];
          ladderInfoAccordingToExchange[lader.lad_exchange] = {
            unsoldStockPrice: lader.lad_current_quantity,
          };
        }
      });
    }

    // create order for unsold stocks
    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: laders[0].lad_trading_mode },
    });

    const previousOrders = await dd_orders.findAll({
      where: {
        order_status: "OPEN",
        order_position_id: postnId,
        isDeletedOrders: false,
      },
      raw: true,
    });

    for (const order of previousOrders) {
      await cancelSimulatedOrder(order.order_id, res);
    }

    const units =
      ladderInfoAccordingToExchange[laders[0].lad_exchange].unsoldStockPrice;
    const orderData = {
      order_type: "SELL",
      order_status: "OPEN",
      order_user_id: userId,
      order_position_id: postnId,
      order_automated: true,
      order_open_price: openPrice,
      order_trading_mode: laders[0].lad_trading_mode,
      order_units: -units,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: laders[0].lad_exchange,
      order_ticker_id: tickerId,
      order_stock_name: tickerName,
      order_follow_up: "NO_FOLLOW_UP",
      // order_ladder_id: laders[0].lad_id,
      recent_run: recentRun?.dataValues?.recent_run_id,
      order_lad_unsold_stocks_cash_gain: 0,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0,
      cumulative_executed_orders: 0,
    };

    const sellOrderObject = await dd_orders.create(orderData, { plain: true });

    let currentExecutedUnits = 0;
    let currentExtraCashGenerated = 0;
    let currentTotalRealizedProfit = 0;
    let currentTotalUnsoldStockCashGain = 0;
    let currentCashGain = 0;
    let currentExecutedPrice = 0;
    let executionStatus = null;

    for (let ladder of laders) {
      const order = {
        id: sellOrderObject.order_id,
        units: -ladder.lad_current_quantity,
        price: sellOrderObject.order_open_price,
        productType: "LIMIT",
        orderType: sellOrderObject.order_type,
        tickerId: sellOrderObject.order_ticker_id,
        userId: sellOrderObject.order_user_id,
        tradingMode: ladder.lad_trading_mode,
      };

      const brokerOrderDetails = await simulatedBroker(order);

      if (
        brokerOrderDetails.status == "Executed" &&
        brokerOrderDetails.orderType == "SELL"
      ) {
        sellOrderObject.order_ladder_id = ladder.lad_id;
        await dd_orders.update(
          { order_ladder_id: ladder.lad_id },
          {
            where: {
              order_id: sellOrderObject.order_id,
            },
          }
        );

        executionStatus = brokerOrderDetails.status;
        currentExecutedPrice += brokerOrderDetails.executedPrice;
        currentExecutedUnits += brokerOrderDetails.executedUnits;

        // await scheduleCronJob(
        //   userId,
        //   ladder.lad_id,
        //   res,
        //   sellOrderObject.order_id
        // );

        const trade = await dd_trades.findOne({
          where: {
            trade_ladder_id: ladder.lad_id,
            trade_status: "UNSETTLED",
          },
          order: [["createdAt", "DESC"]],
          raw: true,
        });

        const purchasePrice = trade.trade_execution_price;

        let type = `SELL Trade Execute`;
        let jsonData = {};

        jsonData.trade_exe_price = convertToCurrency(
          brokerOrderDetails.executedPrice
        );
        jsonData.ticketNumber = order.id;
        jsonData.sellQuantity = order.units;
        jsonData.profit = convertToCurrency(
          (
            -order.units *
            (convertToCurrency(brokerOrderDetails.executedPrice) -
              convertToCurrency(purchasePrice))
          ).toFixed(2)
        );

        await create_user_activity(
          `${sellOrderObject.order_stock_name} Sell Order Executed.`,
          order.userId,
          ladder.lad_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        console.log("at line number 3580");
        const cashGain = await calculateCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );

        currentCashGain += cashGain;

        await create_user_activity(
          `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
          order.userId,
          ladder.lad_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const extraCashGenerated = await calculateNewExtraCashGenerated(
          cashGain,
          sellOrderObject.order_id,
          ladder.lad_id,
          res
        );

        currentExtraCashGenerated += extraCashGenerated;

        await create_user_activity(
          `Extra cash generated for order ${order.id} : ${currentExtraCashGenerated}.`,
          order.userId,
          ladder.lad_id,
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
            ladder.lad_id,
            extraCashGenerated,
            res
          );

        currentTotalRealizedProfit += totalRealizedProfit;
        currentTotalUnsoldStockCashGain += totalUnsoldStockCashGain;

        console.log("at line number 3600");
        await updateOrderTradesParameters(
          sellOrderObject.order_id,
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );

        console.log("realizedProfit", totalRealizedProfit);

        await updateOrdersTradePerformanceParameters(
          sellOrderObject.order_id,
          totalRealizedProfit,
          res
        );
        await updateOrdersTradeRelationParameters(
          sellOrderObject.order_id,
          null,
          ladder.lad_id,
          null,
          res
        );

        // await updateOrderStatusParameters(
        //   sellOrderObject.order_id,
        //   "CLOSED",
        //   brokerOrderDetails.executedUnits,
        //   cashGain,
        //   brokerOrderDetails.executedPrice,
        //   res
        // );

        const previousTradeId = await findPreviousTradeId(
          ladder.lad_id,
          sellOrderObject.order_user_id,
          res
        );

        const cashNeededForCurrentOrder =
          await calculateCashNeededForCurrentOrder(sellOrderObject, ladder);

        await create_user_activity(
          `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
          order.userId,
          ladder.lad_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );
        const cashNeededForPreviousOrder =
          await calculateCashNeededForPreviousOrder(ladder);
        const differenceInPrevAndCurrentcashNeededOfALadder =
          cashNeededForCurrentOrder - cashNeededForPreviousOrder;
        console.log("at line number 3650");
        await updateLadderStatusParameters(
          ladder.lad_id,
          cashGain,
          brokerOrderDetails.executedPrice,
          brokerOrderDetails.executedUnits,
          true,
          sellOrderObject.order_open_price,
          cashNeededForCurrentOrder,
          res
        );
        console.log("at line number 3661");
        await updateLadderRelationParameters(
          ladder.lad_id,
          previousTradeId,
          null,
          res
        );
        console.log("at line number 3668");
        await updateLadderPerformanceParameters(
          ladder.lad_id,
          extraCashGenerated,
          totalRealizedProfit,
          res
        );
        console.log("at line number 3675");
        await updateLadderCalculatedParameters(
          ladder.lad_id,
          totalUnsoldStockCashGain,
          res
        );
        console.log("at line number 3681");
        await updateOrdersTradeRelationParameters(
          sellOrderObject.order_id,
          previousTradeId,
          null,
          null,
          res
        );
        console.log("at line number 3689");
        // await updateLadderRecentOrderAndPrevNextParameters(
        //   ladder.lad_id,
        //   sellOrderObject.order_id
        // );
        console.log("at line number 3694");
        const positionDetails = await createOrUpdatePosition(
          cashGain,
          brokerOrderDetails.executedUnits,
          totalRealizedProfit,
          extraCashGenerated,
          sellOrderObject,
          totalUnsoldStockCashGain,
          res
        );
        console.log("at line number 3704");
        await updateAccountPerformanceParameters(
          sellOrderObject,
          totalRealizedProfit,
          extraCashGenerated
        );
        console.log("at line number 3710");
        await updateAccountCalculatedValuesParameters(
          sellOrderObject,
          totalUnsoldStockCashGain,
          differenceInPrevAndCurrentcashNeededOfALadder
        );
        console.log("at line number 3716");
        await updateTradeRelationParameters(
          previousTradeId,
          positionDetails.postn_id,
          res
        );

        await updateOrderPerformanceParameters(
          sellOrderObject.order_id,
          currentTotalRealizedProfit,
          currentExtraCashGenerated,
          res
        );

        console.log("at line number 3754");
        // await updateCumulativeExtraCashGenerated(
        //   ladder.lad_id,
        //   orderObject.order_id,
        //   userId,
        //   res
        // );
        console.log("at line number 3760");
      }
    }

    if (executionStatus == "Executed") {
      await updateOrderStatusParameters(
        sellOrderObject.order_id,
        "CLOSED",
        currentExecutedUnits,
        currentCashGain,
        currentExecutedPrice,
        res
      );

      await Promise.all(
        laders.map(async (ladder) => {
          await updateNumberOfTradesCountOfLadder(ladder.lad_id);
        })
      );

      await dd_orders.update(
        { order_ladder_id: null },
        {
          where: {
            order_id: sellOrderObject.order_id,
          },
        }
      );

      await dd_positions.update(
        { postn_position_status: "CLOSED" },
        { where: { postn_id: postnId } }
      );
      const lad_inactivate_time = new Date();
      await dd_ladders_implementation.update(
        {
          lad_status: "INACTIVE",
          lad_deleted: 1,
          lad_inactivate_time: lad_inactivate_time,
          lad_delete_time: lad_inactivate_time,
        },
        {
          where: { lad_position_id: postnId },
        }
      );

      return successResponse(
        res,
        200,
        "Success",
        "Position successfully closed."
      );
    } else {
      return successResponse(
        res,
        200,
        "Success",
        "Sell order for position created."
      );
    }
  } catch (error) {
    console.log(error);
    return errorResponse(res, 500);
  }
};

const ClosePositions = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const { postnId, productType, limitPrice } = req.body;

    const laders = await dd_ladders_implementation.findAll({
      where: {
        lad_position_id: postnId,
        lad_deleted: 0,
        lad_current_quantity: { [Op.gt]: 0 },
        isDeleteLadImp: false,
      },
      order: [["createdAt", "ASC"]],
      raw: true,
    });

    if (!laders.length) {
      throw NotFoundError("No active ladders found for the position.");
    }

    let price = null;
    if (laders[0].lad_trading_mode == "REAL") {
      const user = { broker: "AngelOne", userId: id };
      const traTradingService = new TradingService(user);
      const ltp_data = await traTradingService.getLatestPrice(laders[0].lad_ticker_id);
      price = ltp_data.ltp;
    } else {
      price = await getMarketPrice(laders[0]);
    }

    // calculate total unsold stocks
    let ladderInfoAccordingToExchange = {};
    let exchanges = [];

    laders.forEach((lader) => {
      if (ladderInfoAccordingToExchange[lader.lad_exchange]) {
        ladderInfoAccordingToExchange[lader.lad_exchange].unsoldStockPrice +=
          lader.lad_current_quantity;
      } else {
        exchanges.push(lader.lad_exchange);
        ladderInfoAccordingToExchange[lader.lad_exchange] = {
          unsoldStockPrice: lader.lad_current_quantity,
        };
      }
    });

    const openPrice = productType === "LIMIT" ? limitPrice : price;
    const units =
      ladderInfoAccordingToExchange[laders[0].lad_exchange].unsoldStockPrice;

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: laders[0].lad_trading_mode },
    });

    const previousOrders = await dd_orders.findAll({
      where: {
        order_status: "OPEN",
        order_position_id: postnId,
        isDeletedOrders: false,
      },
      raw: true,
    });

    if (previousOrders.length > 0) {
      if (laders[0].lad_trading_mode == "REAL") {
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

    const orderData = {
      order_type: "SELL",
      order_status: "OPEN",
      order_user_id: userId,
      order_position_id: postnId,
      order_automated: true,
      order_open_price: openPrice,
      order_trading_mode: laders[0].lad_trading_mode,
      order_units: -units,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: laders[0].lad_exchange,
      order_ticker_id: laders[0].lad_ticker_id,
      order_stock_name: laders[0].lad_ticker,
      order_follow_up: "NO_FOLLOW_UP",
      order_lad_unsold_stocks_cash_gain: 0,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0,
      cumulative_executed_orders: 0,
      // order_ladder_id: laders[0].lad_id,
      recent_run: recentRun?.dataValues?.recent_run_id,
    };

    let sellOrderDetails;
    if (laders[0].lad_trading_mode === "REAL") {
      sellOrderDetails = await createRealTradingOrder(orderData, {
        orderType: productType,
      });
      await createSellOrderTradeRelationForClosePosition(
        sellOrderDetails,
        postnId,
        res
      );
      return successResponse(
        res,
        200,
        "Success",
        "Sell order successfully created for close position."
      );
    } else {
      sellOrderDetails = await createOrder(
        orderData,
        orderData.order_trading_mode
      );
    }
    await createSellOrderTradeRelationForClosePosition(
      sellOrderDetails,
      postnId,
      res
    );

    const order = {
      id: sellOrderDetails.createOrderList[0].order_id,
      units: sellOrderDetails.createOrderList[0].order_units,
      price: sellOrderDetails.createOrderList[0].order_open_price,
      productType: productType,
      orderType: sellOrderDetails.createOrderList[0].order_type,
      tickerId: sellOrderDetails.createOrderList[0].order_ticker_id,
      userId: sellOrderDetails.createOrderList[0].order_user_id,
      tradingMode: sellOrderDetails.createOrderList[0].order_trading_mode,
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
        `${orderData.order_stock_name} SELL Order Executed.`,
        order.userId,
        orderData.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );

      type = `SELL Trade Execute`;
      jsonData = {};
      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = order.id;
      jsonData.sellQuantity = order.units;

      await create_user_activity(
        `${orderData.order_stock_name} SELL Order Executed For close position: ${postnId}`,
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
        sellOrderDetails.createOrderList[0].order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const time = Date.now();
      const brokerageCalculator = new BrokerageCalculator();
      const units = Math.abs(order.units);
      const brokerage = brokerageCalculator.calculationBrokerage(
        units,
        convertToCurrency(brokerOrderDetails.executedPrice)
      );
      const tax_details = brokerageCalculator.taxCalculation(
        units,
        convertToCurrency(brokerOrderDetails.executedPrice),
        brokerage,
        false
      );

      await dd_orders.update(
        {
          order_status: "CLOSED",
          order_execution_time: time,
          actual_brokerage_cost: brokerage.toFixed(2),
          total_tax_cost: tax_details.total.toFixed(2),
        },
        { where: { order_id: order.id } }
      );

      if (laders[0].lad_trading_mode == "REALTIME-PAPER") {
        await removeOrderFromRedisOrderBook(order.id);
      }

      const { totalRealizedProfit, totalUnsoldStockCashGain } =
        await calculateRealizedProfitAndUnsoldStocksCashGainForClosePosition(
          order.units,
          brokerOrderDetails.executedPrice,
          postnId
        );
      await create_user_activity(
        `Calculated totalRealizedProfit: ${totalRealizedProfit} & totalUnsoldStockCashGain: ${totalUnsoldStockCashGain} for current order ${order.id}`,
        order.userId,
        sellOrderDetails.createOrderList[0].order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await updateOrderTradesParameters(
        order.id,
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );
      await updateOrdersTradePerformanceParameters(
        order.id,
        totalRealizedProfit,
        res
      );

      await updateOrdersTradeRelationParameters(
        order.id,
        null,
        null,
        null,
        res
      );

      for (const ladderDetails of laders) {
        try {
          const units = Math.abs(ladderDetails.lad_current_quantity);
          const brokerage = brokerageCalculator.calculationBrokerage(
            units,
            convertToCurrency(brokerOrderDetails.executedPrice)
          );
          const tax_details = brokerageCalculator.taxCalculation(
            units,
            convertToCurrency(brokerOrderDetails.executedPrice),
            brokerage,
            false
          );

          const ladder_brokerage =
            convertToCurrency(ladderDetails.actual_brokerage_cost) + brokerage;
          const ladder_tax_details =
            convertToCurrency(ladderDetails.total_tax_cost) + tax_details.total;

          const cashGain = await calculateCashGain(
            -units,
            brokerOrderDetails.executedPrice
          );

          const currentFutureStockToBuy = await calculateFutureStockToBuyAndUpdate(order.price, ladderDetails.lad_default_buy_sell_quantity, ladderDetails.lad_step_size, -units, ladderDetails.lad_id);

          await create_user_activity(
            `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const cashNeededForCurrentOrder =
            await calculateNewCashNeededForCurrentOrder(
              orderData,
              currentFutureStockToBuy,
              false,
              -units,
              ladderDetails.lad_id
            );

          const newCashGain =
            convertToCurrency(ladderDetails.lad_cash_gain) + cashGain;

          await dd_ladders_implementation.update(
            {
              lad_cash_gain: newCashGain,
              lad_cash_left:
                convertToCurrency(ladderDetails.lad_cash_allocated) -
                newCashGain,
              lad_current_quantity: 0,
              actual_brokerage_cost: ladder_brokerage.toFixed(2),
              total_tax_cost: ladder_tax_details.toFixed(2),
              lad_cash_needed: cashNeededForCurrentOrder,
              future_stock_to_buy: currentFutureStockToBuy
            },
            { where: { lad_id: ladderDetails.lad_id } }
          );

          await dd_user_account_details.update(
            {
              account_unallocated_cash: Sequelize.literal(
                `account_unallocated_cash + ${cashGain} + ${cashNeededForCurrentOrder}`
              ),
              account_cash_for_new_ladders: Sequelize.literal(
                `account_cash_for_new_ladders + ${cashGain} + ${cashNeededForCurrentOrder}`
              ),
              account_cash_needed_for_active_ladders: Sequelize.literal(
                `account_cash_needed_for_active_ladders - ${cashNeededForCurrentOrder}`
              ),
            },
            {
              where: {
                account_user_id: order.userId,
                account_trading_mode: laders[0].lad_trading_mode,
                isAccountDetailsDeleted: false,
              },
            }
          );
        } catch (error) {
          console.log("error in close position");
        }
      }

      await updatePositionParametersForClosePosition(
        postnId,
        brokerOrderDetails.executedUnits,
        totalRealizedProfit,
        totalUnsoldStockCashGain,
        cashGain
      );
      await updateAccountPerformanceParameters(
        sellOrderDetails.createOrderList[0],
        totalRealizedProfit
      );
      await updateAccountCalculatedValuesParameters(
        sellOrderDetails.createOrderList[0],
        totalUnsoldStockCashGain,
        null
      );

      await updateOrderPerformanceParameters(
        order.id,
        totalRealizedProfit,
        0,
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
        {
          where: {
            lad_position_id: postnId,
            lad_status: "ACTIVE",
            lad_deleted: 0,
            isDeleteLadImp: false,
          },
        }
      );

      await create_user_activity(
        `Position closed, position ID: ${orderData.order_position_id}.`,
        orderData.order_user_id,
        null,
        {},
        "Calculate Details",
        1,
        null,
        res
      );
      return successResponse(
        res,
        200,
        "Success",
        "Position successfully closed."
      );
    } else {
      await create_user_activity(
        `Sell order created for position: ${postnId}`,
        orderData.order_user_id,
        null,
        {},
        "Calculate Details",
        1,
        null,
        res
      );
      return successResponse(
        res,
        200,
        "Success",
        "Sell order created for close position."
      );
    }
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Close Position."
      ),
      req.url
    );
  }
};
const downloadPositionCsv = async (req, res) => {
  try {
    let userAllPositions = await dd_positions.findAll({
      where: {
        postn_user_id: parseInt(req.params.id),
        postn_position_status: "OPEN",
        isDeletedPosition: false,
        postn_trading_mode: req.current_trading_mode,
      },
      raw: true,
    });
    console.log("userAllPositions", userAllPositions);
    if (userAllPositions.length === 0) {
      return errorResponse(
        res,
        new NotFoundError(
          "No position found.",
          404,
          "Please check your search criteria and try again."
        ),
        req.url
      );
    }

    let filteredPositions = [];
    for (let position of userAllPositions) {
      let tempObj = {};

      // Fetch current price using ticker_id directly
      // let currentPrice = await dd_selected_stocks.findOne({
      //   where: {
      //     ss_ticker_id: position.postn_ticker_id,
      //     ss_reg_id: parseInt(req.params.id),
      //   },
      //   attributes: ["ss_simulated_price"],
      //   raw: true,
      // });

      let currentPrice = await dd_user_stock.findOne({
        where: {
          us_ticker_id: position.postn_ticker_id,
          user_id: parseInt(req.params.id),
          isDeleteUserStock: false,
        },
        attributes: ["us_simulated_price"],
        raw: true,
      });

      console.log("currentPrice", currentPrice);

      // Fetch ladder details
      let ladderDetails = await dd_ladders_implementation.findOne({
        where: {
          lad_user_id: parseInt(req.params.id),
          lad_ticker: position.postn_ticker,
          lad_trading_mode: req.current_trading_mode,
        },
        raw: true,
      });

      console.log("ladderDetails", ladderDetails);
      // Calculate total profit/loss
      let totalProfitLoss =
        parseInt(position.postn_total_quantity) *
          parseFloat(currentPrice.us_simulated_price) -
        parseFloat(ladderDetails.lad_initial_buy_price) *
          parseInt(ladderDetails.lad_initial_buy_quantity);

      // Fill tempObj with calculated details
      tempObj.no = filteredPositions.length + 1;
      tempObj.stock_name = position.postn_ticker;
      tempObj.quantity = position.postn_total_quantity;
      tempObj.total_profit_and_loss = totalProfitLoss;
      tempObj.average_purchase_price = (
        -Number(position.postn_cash_gain) /
        Number(position.postn_total_quantity)
      ).toFixed(2);
      tempObj.current_price = parseFloat(currentPrice.us_simulated_price);
      filteredPositions.push(tempObj);
    }

    // Fetch user details for email
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: parseInt(req.params.id) },
      raw: true,
    });

    let userData = {
      email: userDetails.reg_email,
      name: userDetails.reg_username,
      message: `A CSV document is attached containing user position records.`,
    };

    // Attachments and email details
    const otherAttachments = [
      {
        filename: "csvLogo.png",
        path: global.__basedir + "/assets/csvLogo.png",
        cid: "csvLogo@123",
      },
    ];
    let emailSubject = "User-Position-CSV";
    let fileName = `${userDetails.reg_username}-Position`;
    let selectedTemplate = "analytics";

    console.log("filteredPositions", filteredPositions);

    if (filteredPositions.length == 0) {
      return errorResponse(
        res,
        new NotFoundError(
          "No position found.",
          404,
          "Please check your search criteria and try again."
        ),
        req.url
      );
    }
    nodemailer.nodemailer(
      filteredPositions,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );

    return successResponse(
      res,
      200,
      "The position CSV file has been generated and sent to your email.",
      {
        description: "CSV file created and emailed.",
        suggestion: "Please check your email for the CSV file.",
      }
    );
  } catch (err) {
    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred on the server.",
        500,
        "Please try again later or contact support."
      ),
      req.url
    );
  }
};

module.exports = {
  fetchAllOpenPositions,
  fetchAllOpenPositionsPostMethod,
  closePosition,
  downloadPositionCsv,
  ClosePositions,
};
