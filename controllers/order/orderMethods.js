const { dd_orders } = require("../../models/order/orderModel");
const {dd_registrations} = require("../../models/user/registrationModel");
const {
  dd_orders_trades,
} = require("../../models/ordersTrades/ordersTradesModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { create_user_activity } = require("../activity/activityMethods.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const {
  errorResponse,
  successResponse,
  BadRequestError,
  InternalServerError,
  NotFoundError,
} = require("../errorhandler/responseHandler");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion.js");
const {
  createOrUpdatePosition,
  getPositionValueRequiredParameterList,
  updatePositionLastExecutionPrice,
  updatePositionParametersForClosePosition,
} = require("../position/positionMethods");
const { updateCountFieldsInAccountTbl } = require("../account/accountMethods");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const {
  calculateCashGain,
  calculateExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateCashNeededForPreviousOrder,
  calculateNewExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGainForClosePosition,
  calculateCashNeededForCurrentOrder,
  calculateFutureStockToBuyAndUpdate,
  calculateNewCashNeededForCurrentOrder,
  calculateAddCashToLadderValues,
  calculateWithdrawCashFromLadderValues,
  calculateModifyTargetLadderValues,
} = require("../calculations/calculations");
const { checkWithPricesDummy } = require("../dummy/checkWithPricesDummy");

const dotenv = require("dotenv");
dotenv.config();

const { orderQueue, getAddCashValue, deleteAddCashValue, getWithdrawCashValue, deleteWithdrawCashValue, getModifyTargetValue, deleteModifyTargetValue } = require("../../checkQueue.js");

const {
  updateLadderStatusParameters,
  updateLadderRelationParameters,
  updateLadderPerformanceParameters,
  updateLadderCalculatedParameters,
  updateLadderTimeToRecoverInMonth,
} = require("../ladder/ladderUpdateMethods");

const {
  s,
  updateAccountPerformanceParameters,
  updateAccountCalculatedValuesParameters,
  accountWithDrawCashUpdate,
  updateAccountUnallocatedAndLadderCashAllocated,
} = require("../account/accountUpdateMethods.js");
const {
  updateOrdersTradePerformanceParameters,
  updateOrdersTradeRelationParameters,
  createOrderTrades,
  updateOrderTrades,
} = require("../orderTrade/orderTradeMethods");
const {
  updateOrdersTradeStatusParameters,
  updateOrderTradesParameters,
} = require("../orderTrade/orderUpdateMethods");
const {
  fetchLadderQuantity,
  getSimulatedCurrentPriceWithTickerAndTickerId,
} = require("../reuse/reusableMethods");
const {
  createTrade,
  updateTradeRelationParameters,

  findPreviousTradeId,
  createTradeforReplicate,
  getUnrealizedProfitRequiredParameterList,
} = require("../trade/tradeMethods");
const { checkWithPrice } = require("./orderGenerationMethods");
const { handleLimitOrdersValidations } = require("./orderValidationMethods");
const { dd_selected_stocks } = require("../../util/associations.js");
const {
  addLadderCashNeededInAccountUnallocatedCash,
} = require("../account/accountUpdateMethods");
const { dd_positions } = require("../../models/position/positionModels");
const { Op, Sequelize } = require("sequelize");

const { updateTradeforReduce } = require("../trade/tradeMethods.js");
const { scheduleCronJob } = require("../cronScheduler/cronMethods.js");
const {
  fetchDefaultBuySellQtyOfLadder,
  fetchLadderStepSize,
} = require("../reuse/reuseable2Methods.js");
const { dd_stock } = require("../../models/stock/stockModel.js");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel.js");
const { dd_user_stock } = require("../../models/stock/userStocksModel.js");
const {
  fetchAllClosedOrderTrades,
} = require("../orderTrade/orderTradeController.js");
const {
  updateOrderRelationParameters,
  checkOrderStatusParameter,
} = require("./orderUpdateMethods.js");
const {
  angelOneModifyRuleMethod,
  cancelOrderAndOrderTradesFromDb,
  cancelOrderAndOrderTradesDueToSubscription,
} = require("../brokerApis/angelOneApis/angelOneMethods.js");
const { sequelizeInstance } = require("../../util/database.js");
const { cashHoldingOrder } = require("./cashNeededholding.js");
const TradingService = require("../../broker/tradingService.js");
const {
  createRealTradingOrder,
} = require("../websocket/angelOneWebSocket/brokerWebSocketService.js");
const {
  addOrderInRedisOrderBook,
  removeOrderFromRedisOrderBook,
} = require("./orderBookRedis.js");
const BrokerageCalculator = require("../../broker/brokerageCalculation.js");

const {
  sendPushNotification,
} = require("../../services/pushNotificationService.js");
const { dd_fcm_token } = require("../../models/firebase/ddFCMTokenModel.js");
const {
  FOMO_TIME_IN_MINUTES,
} = require("../../helpers/constants/queueContant.js");
const { getLatestStockPrice, getCurrentPriceBasedOnTradingMode } = require("../stock/stockMethods.js");
const { dd_brokerage_and_taxes } = require("../../models/brokerageAndTaxes/brokerageAndTaxes.js");
const { validateRealTimePriceSocketForRealTrading } = require("../websocket/angelOneWebSocket/brokerWebSocketMethods.js");
const { sendWhatsAppMessage } = require("../../services/whatsappMessage.js");
const { groupWhatsAppMessage } = require("../../services/groupWhatsappMessage.js");
const { Stm } = require("../../util/strategies/Stm.js");


function adjustOrderPrice(orderObject) {
  const orderPrice = convertToCurrency(orderObject.order_open_price);
  const orderIsBuy = orderObject.order_type === "BUY";
  let tickSize = 0;

  if (orderObject.order_exchange === "NSE") {
    if (orderPrice < 250) tickSize = 0.01;
    else if (orderPrice < 1000) tickSize = 0.05;
    else if (orderPrice < 5000) tickSize = 0.10;
    else if (orderPrice < 10000) tickSize = 0.50;
    else if (orderPrice < 20000) tickSize = 1.00;
    else tickSize = 5.00;
  } else if (orderObject.order_exchange === "BSE") {
    tickSize = orderPrice < 100 ? 0.01 : 0.05;
  }

  if (tickSize > 0) {
    let remainder = (orderPrice % tickSize).toFixed(2);
    remainder = convertToCurrency(remainder);

    if (orderIsBuy && remainder != tickSize) {
      orderObject.order_open_price = (orderPrice - remainder).toFixed(2);
    } else if (!orderIsBuy && remainder != 0) {
      orderObject.order_open_price = (orderPrice + (tickSize - remainder)).toFixed(2);
    }
  }

  return orderObject;
}
const createOrder = async (orderObject, tradingMode, isInitialBuy = false) => {
  try {
    console.log("orderObject from createOrder", orderObject);
    let duplicateOrderList = [];
    let createOrderList = [];

    // If transaction is not provided, create one

    let isDuplicateOrder = await dd_orders.findOne({
      where: orderObject,
      raw: true,
    });

    const recent_run = await dd_recent_run.findOne({
      where: {
        user_id: orderObject?.order_user_id,
        trading_mode: orderObject?.order_trading_mode,
      },
      raw: true,
    });

    console.log("here is the isDuplicatedOrder", isDuplicateOrder);

    if (isDuplicateOrder) {
      duplicateOrderList.push(orderObject);
    } else {
      if (recent_run) {
        orderObject.recent_run = recent_run?.recent_run_id;
      }
      // const isGreaterthan250 = orderObject.order_open_price >= 250;
      const orderIsBuy = orderObject.order_type == "BUY";
      // if (isGreaterthan250) {
      //   let difference = orderIsBuy
      //     ? (convertToCurrency(orderObject.order_open_price) % 0.05).toFixed(2)
      //     : (
      //       0.05 -
      //       (convertToCurrency(orderObject.order_open_price) % 0.05)
      //     ).toFixed(2);

      //   if (convertToCurrency(difference) != 0.05) {
      //     if (orderIsBuy) {
      //       let newPrice = (
      //         convertToCurrency(orderObject.order_open_price) -
      //         convertToCurrency(difference)
      //       ).toFixed(2);
      //       orderObject.order_open_price = newPrice;
      //     } else {
      //       let newPrice = (
      //         convertToCurrency(orderObject.order_open_price) +
      //         convertToCurrency(difference)
      //       ).toFixed(2);
      //       orderObject.order_open_price = newPrice;
      //     }
      //   }
      // }
      adjustOrderPrice(orderObject);
      // const orderPrice = convertToCurrency(orderObject.order_open_price);
      //             const orderIsBuy = orderObject.order_type == "BUY";
      //             let tickSize = 0;

      //             if(orderObject.order_exchange == "NSE"){
      //                 if(orderPrice < 250 ) tickSize = 0.01;
      //                 else if(orderPrice < 1000) tickSize = 0.05;
      //                 else if(orderPrice < 5000) tickSize = 0.10;
      //                 else if(orderPrice < 10000) tickSize = 0.50;
      //                 else if(orderPrice < 20000) tickSize = 1.00;
      //                 else tickSize = 5.00;
      //             } else if(orderObject.order_exchange == "BSE"){
      //                 tickSize = orderPrice < 100 ? 0.01 :0.05
      //             }


      //             if(tickSize > 0){
      //                 let remainder = (orderPrice % tickSize).toFixed(2);
      //                 remainder = convertToCurrency(remainder);

      //                 if(orderIsBuy && remainder != tickSize){
      //                     const newPrice = (orderPrice - remainder).toFixed(2);
      //                     orderObject.order_open_price = newPrice;
      //                 }else if(!orderIsBuy && remainder != 0){
      //                     const newPrice = ( orderPrice + (tickSize - remainder)).toFixed(2);
      //                      orderObject.order_open_price = newPrice;
      //                 }

      //             }

      const brokerageCalculator = new BrokerageCalculator("Angel one");
      await brokerageCalculator.loadBrokerDetails();
      const units = Math.abs(convertToUnits(orderObject.order_units));
      const price = convertToCurrency(orderObject.order_open_price);
      const brokerage = brokerageCalculator.calculationBrokerage(units, price);
      const tax_details = brokerageCalculator.taxCalculation(
        units,
        price,
        brokerage,
        orderObject.order_type == "BUY" ? true : false
      );

      orderObject.estimated_brokerage_cost = brokerage.toFixed(2);
      orderObject.estimated_total_tax_cost = tax_details.total.toFixed(2);

      const orderDetails = await dd_orders.create(orderObject);
      if (tradingMode == "REALTIME-PAPER") {
        await addOrderInRedisOrderBook(
          orderDetails.order_stock_name,
          orderDetails.order_exchange,
          orderDetails.order_open_price,
          orderDetails.order_id,
          orderIsBuy ? "buy" : "sell",
          orderDetails.order_user_id
        );
      }

      //worked on Account Calculations APIs  in real-trade and tested. Currently worked on Push Notification when order is execute in real-time paper and real trade mode.
      console.log(orderDetails, "here is the orderDetails");
      orderObject.order_id = orderDetails.dataValues.order_id;
      createOrderList.push(orderDetails.dataValues);

      if (orderDetails?.dataValues?.order_trading_mode == "REALTIME-PAPER") {
        const fcmTokenDetails = await dd_fcm_token.findOne({
          where: {
            fcm_user_id: orderObject?.order_user_id,
          },
          order: [["created_at", "DESC"]],
          raw: true,
        });

        await sendPushNotification(
          [fcmTokenDetails?.fcm_token],
          "Order Created",
          `${orderDetails.dataValues.order_type} ${orderDetails.dataValues.order_units} shares of ${orderDetails.dataValues.order_stock_name} at ₹${orderDetails.dataValues.order_open_price} on ${orderDetails.dataValues.order_exchange}.`
        );

        //call userDetail for sending whatssapp message
     
        try {
     const user = await dd_registrations.findOne({
      where: { reg_id: orderObject?.order_user_id },
      raw: true,
      });

      const normalizedMobile = String(user?.reg_mobile).replace(/\D/g, "");
            await sendWhatsAppMessage({
            jid:`${normalizedMobile}@s.whatsapp.net`,
            message: `Hi ${user?.reg_username} Your order created for ${orderDetails.dataValues.order_type} ${orderDetails.dataValues.order_units} shares of ${orderDetails.dataValues.order_stock_name} at ₹${orderDetails.dataValues.order_open_price} on ${orderDetails.dataValues.order_exchange}.`,
            });
            await groupWhatsAppMessage({
              username: user?.reg_username,
              message: `${user?.reg_username} has order created for ${orderDetails.dataValues.order_type} ${orderDetails.dataValues.order_units} shares of ${orderDetails.dataValues.order_stock_name} at ₹${orderDetails.dataValues.order_open_price} on ${orderDetails.dataValues.order_exchange}.`,
      });
        } catch (error) {
          console.log("Error in sending WhatsApp message:", error);
        }


      }

      orderObject.order_id = orderDetails.dataValues.order_id;
      createOrderList.push(orderDetails.dataValues);
      if (
        isInitialBuy == true
      ) {
        console.log("Adding order to queue for processing...", orderQueue);
        // await orderQueue.add(orderObject, {
        //   delay: 120000,
        //   removeOnComplete: true,
        // });
        if (orderObject.order_trading_mode != "SIMULATION-PAPER") {
          await orderQueue.add(orderObject, {
            delay: 1000 * 60 * FOMO_TIME_IN_MINUTES, // 5 min
            removeOnComplete: true,
          });
        }

      }

      // Call updateCountFieldsInAccountTbl AFTER transaction is committed
      await updateCountFieldsInAccountTbl(
        orderObject.order_user_id,
        tradingMode
      );

      

      return {
        status: true,
        duplicateOrderList,
        createOrderList,
      };
    }
  } catch (error) {
    console.log(error);

    throw error;
  }
};
//cumulative executed orders in the orders table

const updateExecutedOrderCountOfLadder = async (orderId) => {
  try {
    const ladder = await dd_orders.findByPk(orderId, {
      attributes: ["order_ladder_id"],
      raw: true,
    });
    const updatedLadder = await dd_ladders_implementation.increment(
      { lad_executed_orders: 1 }, // increment this column by 1
      { where: { lad_id: ladder.order_ladder_id } }
    );
    console.log(
      "updated from updateExecutedOrderCountOfLadder: ",
      updatedLadder
    );
  } catch (err) {
    console.log("Error from updatedExecutedOrderCountOfLadder: ", err);
    throw err;
  }
};
const updateOpenOrderCountOfLadder = async (ladderId) => {
  try {
    const openOrders = await dd_orders.findAll({
      attributes: ["order_id"],
      where: {
        order_status: "OPEN",
        order_follow_up: "Buy&Sell",
        order_ladder_id: ladderId,
      },
    });
    const countOfOpenOrders = openOrders.length;

    const updatedLadder = await dd_ladders_implementation.update(
      { lad_open_orders: countOfOpenOrders }, // Data to update
      { where: { lad_id: ladderId } } // Where condition
    );
    console.log("here is the updatedLadder: ", updatedLadder);
  } catch (err) {
    console.log("Error in the updateOpenOrderCountOfLadder: ", err);
    throw err;
  }
};
const handleLimitOrders = async (
  orderId,
  userId,
  tradeId,
  limitOrderBuyPrice,
  limitOrderBuyQty,
  limitOrderSellPrice,
  limitOrderSellQty,
  ListOftradesToSettle,
  res
) => {
  try {
    const tradeDetails = await dd_trades.findByPk(tradeId, { raw: true });
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });

    let sellOrderObject = {
      order_type: "SELL",
      order_status: "OPEN",
      order_ladder_name: orderDetails.order_ladder_name,
      order_user_id: userId,
      order_position_id: orderDetails.order_position_id,
      order_ladder_id: orderDetails.order_ladder_id,
      order_automated: 1,
      order_open_price: limitOrderSellPrice,
      order_trading_mode: orderDetails.order_trading_mode,
      order_units: -limitOrderSellQty,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: orderDetails.order_exchange,
      order_ticker_id: orderDetails.order_ticker_id,
      order_stock_name: orderDetails.order_stock_name,
      previous_ladder_order_id: orderId,
      cumulative_executed_orders:
        orderDetails.cumulative_executed_orders + 1 || 0,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0,
      order_lad_unsold_stocks_cash_gain: 0.0,
    };

    console.log("sellOrderObject in handleLimitOrders", sellOrderObject);

    let sellOrderDetails = null;
    if (orderDetails.order_trading_mode == "REAL") {
      sellOrderDetails = await createRealTradingOrder(sellOrderObject);
    } else {
      sellOrderDetails = await createOrder(
        sellOrderObject,
        orderDetails.order_trading_mode
      );
    }

    let sellOrderTradeObject = {
      ot_order_type: "SELL",
      ot_order_status: "OPEN",
      ot_user_id: userId,
      ot_position_id: orderDetails.order_position_id,
      ot_ladder_id: orderDetails.order_ladder_id,
      ot_automated: 1,
      ot_trade_execution_price: null,
      ot_trading_mode: orderDetails.order_trading_mode,
      ot_order_units: -limitOrderSellQty,
      ot_trade_order_units: -limitOrderSellQty,
      ot_trade_units: tradeDetails.trade_unsettled_trade_units,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: orderDetails.order_exchange,
      ot_trade_buy_price: tradeDetails.trade_execution_price,
    };

    if (sellOrderDetails) {
      if (sellOrderDetails.createOrderList.length != 0) {
        // here create a check when the sell order is created
        sellOrderTradeObject.ot_order_id =
          sellOrderDetails.createOrderList[0].order_id;

        for (const trade of ListOftradesToSettle) {
          (sellOrderTradeObject.ot_trade_id = trade.tradeId),
            (sellOrderTradeObject.ot_trade_order_units = trade.qtySettled),
            await createOrderTrades(
              sellOrderTradeObject,
              orderDetails.order_trading_mode,
              res
            );
        }
      }
    }

    let buyOrderObject = {
      order_type: "BUY",
      order_status: "OPEN",
      order_ladder_name: orderDetails.order_ladder_name,
      order_user_id: userId,
      order_position_id: orderDetails.order_position_id,
      order_ladder_id: orderDetails.order_ladder_id,
      order_automated: 1,
      order_open_price: limitOrderBuyPrice,
      order_trading_mode: orderDetails.order_trading_mode,
      order_units: limitOrderBuyQty,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: orderDetails.order_exchange,
      order_ticker_id: orderDetails.order_ticker_id,
      order_stock_name: orderDetails.order_stock_name,
      previous_ladder_order_id: orderId,
      cumulative_executed_orders:
        orderDetails.cumulative_executed_orders + 1 || 0,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0,
      order_lad_unsold_stocks_cash_gain: 0.0,
    };
    console.log("here the buy order is being created");
    let buyOrderDetails = [];
    if (orderDetails.order_trading_mode == "REAL") {
      buyOrderDetails = await createRealTradingOrder(buyOrderObject);
    } else {
      buyOrderDetails = await createOrder(
        buyOrderObject,
        orderDetails.order_trading_mode
      );
    }

    if (orderDetails.order_trading_mode == "REAL") {
      // const deleteOrder = await dd_orders.update({ isDeletedOrders: true }, { where: { order_ladder_id: orderDetails.order_ladder_id, order_follow_up: "Cash_holding_order" } }, { raw: true })

      const ladder = await dd_ladders_implementation.findByPk(
        orderDetails.order_ladder_id,
        { raw: true }
      );
      let { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
        cashHoldingOrder(
          convertToCurrency(ladder.lad_cash_needed),
          convertToCurrency(ladder.lad_initial_buy_price)
        );
      let buyHoldingOrderObject = {
        order_type: "BUY",
        order_status: "OPEN",
        order_ladder_name: orderDetails.order_ladder_name,
        order_user_id: userId,
        order_position_id: orderDetails.order_position_id,
        order_ladder_id: orderDetails.order_ladder_id,
        order_automated: 1,
        order_open_price: actualLowerBuyOrderPrice,
        order_trading_mode: orderDetails.order_trading_mode,
        order_units: unitsToBuyAtLowerPrice,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: orderDetails.order_exchange,
        order_ticker_id: orderDetails.order_ticker_id,
        order_stock_name: orderDetails.order_stock_name,
        previous_ladder_order_id: orderId,
        order_follow_up: "Cash_holding_order",
        cumulative_executed_orders:
          orderDetails.cumulative_executed_orders,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };

      const buyHoldingOrderDetails = await modifyRealCashHoldingOrder(
        buyHoldingOrderObject
      );
    }
    let buyOrderTradeObject = {
      ot_order_type: "BUY",
      ot_order_status: "OPEN",
      ot_user_id: userId,
      ot_position_id: orderDetails.order_position_id,
      ot_ladder_id: orderDetails.order_ladder_id,
      ot_trade_id: tradeId,
      ot_automated: 1,
      ot_trade_execution_price: null,
      ot_trading_mode: orderDetails.order_trading_mode,
      ot_order_units: limitOrderBuyQty,
      ot_trade_units: tradeDetails.trade_unsettled_trade_units,
      ot_trade_order_units: limitOrderBuyQty,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: orderDetails.order_exchange,
      ot_trade_buy_price: tradeDetails.trade_execution_price,
    };

    if (buyOrderObject && sellOrderDetails) {
      if (buyOrderDetails.createOrderList.length != 0) {
        buyOrderTradeObject.ot_order_id =
          buyOrderDetails.createOrderList[0].order_id;

        await createOrderTrades(
          buyOrderTradeObject,
          orderDetails.order_trading_mode,
          res
        );
      }

      if (
        sellOrderDetails.createOrderList.length != 0 &&
        buyOrderDetails.createOrderList.length != 0
      ) {
        await updateOpenOrderCountOfLadder(orderDetails.order_ladder_id);
        let type = `Open Order`;
        let jsonData = {};

        if (orderDetails.order_trading_mode !== "REAL") {
          const currentPrice =
            await getSimulatedCurrentPriceWithTickerAndTickerId(
              orderDetails.order_ticker_id,
              userId,
              orderDetails.order_trading_mode
            );
          console.log("currentPrice000", currentPrice);
          jsonData.currentPrice = convertToCurrency(
            currentPrice[0].us_simulated_price
          );
        } else {
          const stockDetails = await dd_stock.findOne({ where: { ticker_id: orderDetails.order_ticker_id }, raw: true });
          const tickerDetails = { tickerId: orderDetails.order_ticker_id, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
          const getLtpPrice = await getLatestStockPrice(tickerDetails);
          jsonData.currentPrice = convertToCurrency(getLtpPrice);
        }

        jsonData.sell_entry = convertToCurrency(
          sellOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = -convertToUnits(limitOrderSellQty);
        jsonData.buy_entry = convertToCurrency(
          buyOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.buyQuantity = convertToUnits(limitOrderBuyQty);

        await create_user_activity(
          `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) one buy / one sell orders created. ${buyOrderDetails.createOrderList[0].order_id} and ${sellOrderDetails.createOrderList[0].order_id}`,
          userId,
          orderDetails.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
        let sellOrderObjectReturn = {
          order_units: sellOrderObject.order_units,
          order_open_price:
            sellOrderDetails.createOrderList[0].order_open_price,
          order_type: sellOrderObject.order_type,
          order_ticker_id: sellOrderObject.order_ticker_id,
          order_user_id: sellOrderObject.order_user_id,
          order_ladder_id: sellOrderObject.order_ladder_id,
          order_id: sellOrderDetails.createOrderList[0].order_id,
          order_trading_mode:
            sellOrderDetails.createOrderList[0].order_trading_mode,
          previous_ladder_order_id: orderId,
          order_stock_name:
            sellOrderDetails.createOrderList[0].order_stock_name,
        };
        let buyOrderObjectReturn = {
          order_units: buyOrderObject.order_units,
          order_open_price: buyOrderDetails.createOrderList[0].order_open_price,
          order_type: buyOrderObject.order_type,
          order_ticker_id: buyOrderObject.order_ticker_id,
          order_user_id: buyOrderObject.order_user_id,
          order_ladder_id: buyOrderObject.order_ladder_id,
          order_id: buyOrderDetails.createOrderList[0].order_id,
          order_trading_mode:
            buyOrderDetails.createOrderList[0].order_trading_mode,
          previous_ladder_order_id: orderId,
          order_stock_name: buyOrderDetails.createOrderList[0].order_stock_name,
        };
        console.log("heelloooooowa");
        return [sellOrderObjectReturn, buyOrderObjectReturn];
      }
    }
  } catch (error) {
    console.log("error", error);
    throw error;
    // return errorResponse(res, 500, error);
  }
};

const handleInitialOrder = async (userId, tradingMode, ladderObject) => {
  try {
    const orderObject = {
      order_type: "BUY",
      order_status: "OPEN",
      order_user_id: userId,
      order_position_id: null,
      order_ladder_id: ladderObject.lad_id,
      order_automated: 1,
      order_open_price: ladderObject.lad_initial_buy_price,
      order_trading_mode: "SIMULATION-PAPER",
      order_units: ladderObject.lad_initial_buy_quantity,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: ladderObject.lad_exchange,
      order_ticker_id: ladderObject.lad_ticker_id,
      order_stock_name: ladderObject.lad_ticker,
    };
    return orderObject;
  } catch (error) {
    return { status: false, error: error };
  }
};

const updateOrderStatusParameters = async (
  orderId,
  orderStatus,
  orderClosedUnits,
  orderCashGain,
  orderExecutionPrice,
  orderLadderCurrentQuantity = 0,
  totalTradeUnits = 0,
  orderUnsettledUnits = 0,
  otTradeUnits = 0,
  res,
  isInitialBuy = false,
  cashNeededForCurrentOrder
) => {
  try {
    console.log(
      "orderId orderStatus orderClosedUnits orderCashGain orderExecutionPrice",
      orderId,
      orderStatus,
      orderClosedUnits,
      orderCashGain,
      orderLadderCurrentQuantity,
      orderExecutionPrice
    );
    const updateData = {};
    const brokerageCalculator = new BrokerageCalculator("Angel one");
    await brokerageCalculator.loadBrokerDetails();

    if (orderStatus !== null && orderStatus !== undefined) {
      updateData.order_status = orderStatus;
    }
    if (orderClosedUnits !== null && orderClosedUnits !== undefined) {
      updateData.order_closed_units = orderClosedUnits;
      updateData.order_lad_current_quantity =
        orderLadderCurrentQuantity + orderClosedUnits;
    }
    if (orderCashGain !== null && orderCashGain !== undefined) {
      updateData.order_cash_gain = orderCashGain;
    }
    if (orderExecutionPrice !== null && orderExecutionPrice !== undefined) {
      updateData.order_execution_price = orderExecutionPrice;
    }
    if (cashNeededForCurrentOrder !== null && cashNeededForCurrentOrder !== undefined) {
      updateData.order_lad_cash_needed = cashNeededForCurrentOrder;
    }
    if (orderClosedUnits !== null && orderClosedUnits !== undefined) {
      const units = Math.abs(orderClosedUnits);
      const price = convertToCurrency(orderExecutionPrice);
      const orderDetails = await dd_orders.findByPk(orderId, {
        attributes: ["order_type"],
        raw: true,
      });
      const brokerage = brokerageCalculator.calculationBrokerage(units, price);
      const tax_details = brokerageCalculator.taxCalculation(
        units,
        price,
        brokerage,
        orderDetails.order_type == "BUY" ? true : false
      );

      updateData.actual_brokerage_cost = brokerage.toFixed(2);
      updateData.total_tax_cost = tax_details.total.toFixed(2);
    }

    // does not work when the price is going down, check TODO
    // solved the issue
    const time = Date.now();
    updateData.order_execution_time = time;
    console.log("== Debug Info ==");
    console.log("totalTradeUnits:", totalTradeUnits);
    console.log("otTradeUnits:", otTradeUnits);
    console.log("orderClosedUnits:", orderClosedUnits);
    updateData.order_settled_trade_units = 0;
    const orderDetails = await dd_orders.findOne({
      attributes: [
        "order_exchange",
        "order_stock_name",
        "order_type",
        "order_trading_mode",
        "order_user_id"
      ],
      where: { order_id: orderId },
      raw: true,
    });
    if (isInitialBuy) {
      updateData.order_settled_trade_units = totalTradeUnits - otTradeUnits;
      if (orderDetails.order_trading_mode == "REALTIME-PAPER") {
        await removeOrderFromRedisOrderBook(orderId);
      }
    } else {
      updateData.order_settled_trade_units =
        totalTradeUnits - otTradeUnits - orderClosedUnits;
    }
    updateData.order_unsettled_trade_units = otTradeUnits + orderClosedUnits;

    console.log(
      "Calculated order_settled_trade_units:",
      updateData.order_settled_trade_units
    );
    console.log(
      "Calculated order_unsettled_trade_units:",
      updateData.order_unsettled_trade_units
    );
    console.log("================");
    // updateData.order_lad_unsold_stocks_cash_gain = ;

    if (orderDetails.order_trading_mode == "REALTIME-PAPER") {
      await removeOrderFromRedisOrderBook(orderId);
    }

    if (orderDetails.order_trading_mode == "REAL") {
      const isValidate = await validateRealTimePriceSocketForRealTrading(orderDetails.order_user_id);
      if (isValidate) {
        await removeOrderFromRedisOrderBook(orderId);
      }
    }

    const isOrderStatusParameters = await dd_orders.update(updateData, {
      where: { order_id: orderId },
    });
    await updatePositionLastExecutionPrice(orderId, orderExecutionPrice);
    await updateExecutedOrderCountOfLadder(orderId);
    // checkOrderStatusParameter(orderId)
    console.log("isOrderStatusParameters==", isOrderStatusParameters);
  } catch (error) {
    console.log("error", error);
    throw error;
    // return errorResponse(res, 500);
  }
};


const updateBrokerageAndTaxesInOrder = async (brokerOrderDetails, orderId, orderObject = null) => {
  const updateData = {};
  if (
    brokerOrderDetails.brokerage !== null &&
    brokerOrderDetails.brokerage !== undefined
  ) {
    updateData.actual_brokerage_cost = brokerOrderDetails.brokerage;
  }
  if (
    brokerOrderDetails.otherCharges !== null &&
    brokerOrderDetails.otherCharges !== undefined
  ) {
    updateData.total_tax_cost = brokerOrderDetails.otherCharges;
  }
  console.log("brokerage_data", updateData);

  await dd_orders.update(updateData, {
    where: { order_id: orderId },
  });

  if (orderObject && orderObject.order_trading_mode == "REAL") {
    const brokerageAndTaxes = await dd_brokerage_and_taxes.findOne({
      where: { reg_id: orderObject.order_user_id },
      order: [["createdAt", "DESC"]],
      attributes: ["cumulative_charges", "brokerage_charges", "tax_and_other_charges"],
      raw: true
    });

    if (brokerageAndTaxes) {
      const cumulativeCharges = convertToCurrency(brokerageAndTaxes?.cumulative_charges || 0);
      const newCumulativeCharges = cumulativeCharges + convertToCurrency(brokerOrderDetails.brokerage) + convertToCurrency(brokerOrderDetails.otherCharges)
      const brokerageAndTaxObj = {
        brokerage_charges: convertToCurrency(brokerOrderDetails.brokerage),
        tax_and_other_charges: convertToCurrency(brokerOrderDetails.otherCharges),
        cumulative_charges: newCumulativeCharges,
        reg_id: orderObject.order_user_id
      }
      await dd_brokerage_and_taxes.create(brokerageAndTaxObj);
    } else {
      const newCumulativeCharges = convertToCurrency(brokerOrderDetails.brokerage) + convertToCurrency(brokerOrderDetails.otherCharges)
      const brokerageAndTaxObj = {
        brokerage_charges: convertToCurrency(brokerOrderDetails.brokerage),
        tax_and_other_charges: convertToCurrency(brokerOrderDetails.otherCharges),
        cumulative_charges: newCumulativeCharges,
        reg_id: orderObject.order_user_id
      }
      await dd_brokerage_and_taxes.create(brokerageAndTaxObj);
    }

  }
};

const updateNumberOfTradesCountOfLadder = async (lad_id) => {
  await dd_ladders_implementation.increment("no_of_orders", {
    by: 1,
    where: { lad_id: lad_id },
  });
};

const updateOrderPerformanceParameters = async (
  orderId,
  orderRealizedProfit,
  orderExtraCashGenerated,
  res
) => {
  try {
    const updateData = {};

    if (orderRealizedProfit !== null && orderRealizedProfit !== undefined) {
      updateData.order_realized_profit = orderRealizedProfit;
    }
    if (
      orderExtraCashGenerated !== null &&
      orderExtraCashGenerated !== undefined
    ) {
      updateData.order_extra_cash_generated = orderExtraCashGenerated;
    }

    const isOrderPerformanceParameters = await dd_orders.update(updateData, {
      where: { order_id: orderId },
    });
  } catch (error) {
    console.log("error", error);
    throw error;
    // return errorResponse(res, 500);
  }
};

const updateCumulativeExtraCashGenerated = async (
  lad_id,
  order_id,
  user_id,
  res
) => {
  try {
    const orders = await dd_orders.findOne({
      attributes: ["cumulative_extra_cash_generated_in_ladder"],
      where: {
        order_user_id: user_id,
        order_ladder_id: lad_id,
        order_status: "CLOSED",
      },
      order: [["createdAt", "DESC"]],
      offset: 1,
      raw: true,
    });

    if (!orders) {
      return;
    }

    const orderDetails = await dd_orders.findOne({
      attributes: ["order_extra_cash_generated"],
      where: {
        order_user_id: user_id,
        order_ladder_id: lad_id,
        order_id: order_id,
      },
      raw: true,
    });

    console.log("orderDetails, order_extra_cash_generated", orderDetails);

    let current_cumulative_extra_cash_generated_sum =
      convertToCurrency(orderDetails.order_extra_cash_generated) +
      convertToCurrency(orders.cumulative_extra_cash_generated_in_ladder);

    await dd_orders.update(
      {
        cumulative_extra_cash_generated_in_ladder:
          current_cumulative_extra_cash_generated_sum,
      },
      {
        where: {
          order_user_id: user_id,
          order_ladder_id: lad_id,
          order_id: order_id,
        },
      }
    );
    console.log(
      "Updating cumulative extra cash generated___",
      current_cumulative_extra_cash_generated_sum
    );
    await create_user_activity(
      `Updating cumulative extra cash generated: ${current_cumulative_extra_cash_generated_sum}`,
      user_id,
      lad_id,
      {},
      "Ladder Update",
      5,
      null,
      res
    );

    console.log("Order updated: ", current_cumulative_extra_cash_generated_sum);
  } catch (error) {
    console.log("error: in updateCumulativeExtraCashGenerated", error);
    throw error;
  }
};

const checkSellOrderForLadder = async (userId, tradingMode, res) => {
  try {
    const sellOrders = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_ladder_id: { [Op.ne]: null },
        order_status: "OPEN",
        order_type: "SELL",
        order_follow_up: "NO_FOLLOW_UP",
        order_trading_mode: tradingMode,
        isDeletedOrders: false,
      },
      raw: true,
    });

    for (const sellOrder of sellOrders) {
      const ladder = await dd_ladders_implementation.findByPk(
        sellOrder.order_ladder_id
      );
      const ladderId = ladder.lad_id;
      const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, { raw: true });


      const order = {
        id: sellOrder.order_id,
        units: sellOrder.order_units,
        price: sellOrder.order_open_price,
        productType: "LIMIT",
        orderType: "SELL",
        tickerId: ladderDetails.lad_ticker_id,
        userId: userId,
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
        jsonData.ticketNumber = order.id;
        jsonData.sellQuantity = order.units;

        await create_user_activity(
          `${sellOrder.order_stock_name} SELL Order Executed.`,
          order.userId,
          ladderDetails.lad_id,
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
          sellOrder.order_ladder_id,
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
            sellOrder.order_ladder_id,
            extraCashGenerated,
            res
          );

        await create_user_activity(
          `Calculated totalRealizedProfit: ${totalRealizedProfit} & totalUnsoldStockCashGain: ${totalUnsoldStockCashGain} for current order ${order.id}`,
          order.userId,
          sellOrder.order_ladder_id,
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
          sellOrder.order_ladder_id,
          null,
          res
        );

        await updateOrderStatusParameters(
          order.id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          cashGain,
          brokerOrderDetails.executedPrice,
          sellOrder.order_lad_current_quantity,
          orderTradeData.trade_total_units, //total trade units
          orderTradeData.ot_order_closed_units,
          orderTradeData.ot_trade_units,
          res
        );
        await updateBrokerageAndTaxesInOrder(brokerOrderDetails, sellOrder.order_id, sellOrder);
        await updateNumberOfTradesCountOfLadder(sellOrder.order_ladder_id);

        await updateOrderPerformanceParameters(
          order.id,
          totalRealizedProfit,
          extraCashGenerated,
          res
        );

        const previousTradeId = await findPreviousTradeId(
          sellOrder.order_ladder_id,
          sellOrder.order_user_id,
          res
        );

        await updateLadderStatusParameters(
          sellOrder.order_ladder_id,
          cashGain,
          brokerOrderDetails.executedPrice,
          sellOrder.order_units,
          true,
          sellOrder.order_open_price,
          null,
          res,
          brokerOrderDetails
        );

        await updateLadderRelationParameters(
          sellOrder.order_ladder_id,
          previousTradeId,
          null,
          res
        );

        await updateLadderPerformanceParameters(
          sellOrder.order_ladder_id,
          extraCashGenerated,
          totalRealizedProfit,
          res
        );

        await updateLadderCalculatedParameters(
          sellOrder.order_ladder_id,
          totalUnsoldStockCashGain,
          res
        );

        await updateOrdersTradeRelationParameters(
          sellOrder.order_id,
          previousTradeId,
          null,
          null,
          res
        );

        await updateLadderRecentOrderAndPrevNextParameters(
          sellOrder.order_ladder_id,
          order.id
        );

        const positionDetails = await createOrUpdatePosition(
          cashGain,
          brokerOrderDetails.executedUnits,
          totalRealizedProfit,
          extraCashGenerated,
          sellOrder,
          totalUnsoldStockCashGain,
          res,
          brokerOrderDetails
        );

        const checkTickerPositionExist = await dd_positions.findOne({
          attributes: ["postn_total_quantity"],
          where: {
            postn_ticker_id: sellOrder.order_ticker_id,
            postn_user_id: sellOrder.order_user_id,
            postn_trading_mode: sellOrder.order_trading_mode,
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
                postn_ticker_id: sellOrder.order_ticker_id,
                postn_user_id: sellOrder.order_user_id,
                postn_trading_mode: sellOrder.order_trading_mode,
                postn_position_status: "OPEN",
                isDeletedPosition: false,
              },
            }
          );
        }

        await updateAccountPerformanceParameters(
          sellOrder,
          totalRealizedProfit,
          extraCashGenerated
        );

        const accountUpdateObj = {
          oldLadderCashLeft: ladderDetails.lad_cash_left,
          cashGain: cashGain,
          ladderAllocatedCash: ladderDetails.lad_cash_allocated,
          ladderOldCashGain: ladderDetails.lad_cash_gain,
        }
        await updateAccountCalculatedValuesParameters(
          sellOrder,
          totalUnsoldStockCashGain,
          null,
          accountUpdateObj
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
      }
    }
  } catch (error) {
    console.log("error", error);
    throw error;
  }
};

const executeDeleteLadderSellOrderForRealTrading = async (
  res,
  order,
  orderObject,
  brokerOrderDetails,
  ladderDetails,
  isInitialBuy
) => {
  try {
    if (
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "SELL"
    ) {
      let type = `SELL Trade Execute`;
      let jsonData = {};

      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = order.id;
      jsonData.sellQuantity = order.units;

      await create_user_activity(
        `${orderObject.order_id} ${orderObject.order_stock_name} (${orderObject.order_exchange}) SELL Order Executed.`,
        order.userId,
        orderObject.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );

      const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

      await create_user_activity(
        `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
        order.userId,
        orderObject.order_ladder_id,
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
          orderObject.order_ladder_id,
          extraCashGenerated,
          res
        );

      await create_user_activity(
        `Calculated totalRealizedProfit: ${totalRealizedProfit} & totalUnsoldStockCashGain: ${totalUnsoldStockCashGain} for current order ${order.id}`,
        order.userId,
        orderObject.order_ladder_id,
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
        orderObject.order_ladder_id,
        null,
        res
      );

      await updateOrderStatusParameters(
        order.id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderObject.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
        res
      );
      await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
      await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);

      await updateOrderPerformanceParameters(
        order.id,
        totalRealizedProfit,
        extraCashGenerated,
        res
      );

      const previousTradeId = await findPreviousTradeId(
        orderObject.order_ladder_id,
        orderObject.order_user_id,
        res
      );

      await updateLadderStatusParameters(
        orderObject.order_ladder_id,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderObject.order_units,
        true,
        orderObject.order_open_price,
        null,
        res,
        brokerOrderDetails
      );

      await updateLadderRelationParameters(
        orderObject.order_ladder_id,
        previousTradeId,
        null,
        res
      );

      await updateLadderPerformanceParameters(
        orderObject.order_ladder_id,
        extraCashGenerated,
        totalRealizedProfit,
        res
      );

      await updateLadderCalculatedParameters(
        orderObject.order_ladder_id,
        totalUnsoldStockCashGain,
        res
      );

      await updateOrdersTradeRelationParameters(
        orderObject.order_id,
        previousTradeId,
        null,
        null,
        res
      );

      await updateLadderRecentOrderAndPrevNextParameters(
        orderObject.order_ladder_id,
        order.id
      );

      const positionDetails = await createOrUpdatePosition(
        cashGain,
        brokerOrderDetails.executedUnits,
        totalRealizedProfit,
        extraCashGenerated,
        orderObject,
        totalUnsoldStockCashGain,
        res,
        brokerOrderDetails
      );

      const checkTickerPositionExist = await dd_positions.findOne({
        attributes: ["postn_total_quantity"],
        where: {
          postn_ticker_id: orderObject.order_ticker_id,
          postn_user_id: orderObject.order_user_id,
          postn_trading_mode: orderObject.order_trading_mode,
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
              postn_ticker_id: orderObject.order_ticker_id,
              postn_user_id: orderObject.order_user_id,
              postn_trading_mode: orderObject.order_trading_mode,
              postn_position_status: "OPEN",
              isDeletedPosition: false,
            },
          }
        );
      }

      await updateAccountPerformanceParameters(
        orderObject,
        totalRealizedProfit,
        extraCashGenerated
      );

      const accountUpdateObj = {
        oldLadderCashLeft: ladderDetails.lad_cash_left,
        cashGain: cashGain,
        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
        ladderOldCashGain: ladderDetails.lad_cash_gain,
      }
      await updateAccountCalculatedValuesParameters(
        orderObject,
        totalUnsoldStockCashGain,
        null,
        accountUpdateObj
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

      await decrementLadderCount(ladderDetails.lad_ticker_id);

      await dd_user_account_details.update(
        {
          account_unallocated_cash: Sequelize.literal(
            `account_unallocated_cash + ${cashGain} + ${convertToCurrency(
              ladderDetails.lad_cash_needed
            )}`
          ),
          account_cash_for_new_ladders: Sequelize.literal(
            `account_cash_for_new_ladders + ${cashGain} + ${convertToCurrency(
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
            account_user_id: order.userId,
            account_trading_mode: ladderDetails.lad_trading_mode,
            isAccountDetailsDeleted: false,
          },
        }
      );

      await create_user_activity(
        `Ladder successfully deleted, ladder ID: ${ladderDetails.lad_id}.`,
        orderObject.order_user_id,
        ladderDetails.lad_id,
        {},
        "Calculate Details",
        1,
        null,
        res
      );
    }
  } catch (error) {
    throw error;
  }
};

const checkSellOrderForPositionReachedToSimulatedPrice = async (
  userId,
  tradingMode,
  res
) => {
  const orders = await dd_orders.findAll({
    where: {
      order_status: "OPEN",
      order_user_id: userId,
      order_ladder_id: { [Op.eq]: null },
      order_follow_up: "NO_FOLLOW_UP",
      order_trading_mode: tradingMode,
      order_type: "SELL",
      isDeletedOrders: false,
    },
    raw: true,
  });

  for (const orderObject of orders) {
    try {
      if (orderObject.order_follow_up == "NO_FOLLOW_UP") {
        const order = {
          id: orderObject.order_id,
          units: orderObject.order_units,
          price: orderObject.order_open_price,
          productType: "LIMIT",
          orderType: orderObject.order_type,
          tickerId: orderObject.order_ticker_id,
          userId: orderObject.order_user_id,
          tradingMode: orderObject.order_trading_mode,
        };

        const { order_position_id: postnId } = orderObject;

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
          throw new NotFoundError("No active ladders found for the position.");
        }

        const brokerOrderDetails = await simulatedBroker(order);

        if (brokerOrderDetails.status == "Executed") {
          await create_user_activity(
            `Position closed, position ID: ${orderObject.order_position_id}.`,
            orderObject.order_user_id,
            null,
            {},
            "Calculate Details",
            1,
            null,
            res
          );

          const time = Date.now();
          const brokerageCalculator = new BrokerageCalculator("Angel one");
          await brokerageCalculator.loadBrokerDetails();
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
            { where: { order_id: orderObject.order_id } }
          );
          await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
          if (orderObject.order_trading_mode == "REALTIME-PAPER") {
            await removeOrderFromRedisOrderBook(order.id);
          }

          let type = `SELL Trade Execute`;
          let jsonData = {};
          jsonData.trade_exe_price = convertToCurrency(
            brokerOrderDetails.executedPrice
          );
          jsonData.ticketNumber = order.id;
          jsonData.sellQuantity = order.units;

          await create_user_activity(
            `${orderObject.order_stock_name} (${orderObject.order_exchange}) SELL Order Executed For close position: ${postnId}`,
            order.userId,
            orderObject.order_ladder_id,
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
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const { totalRealizedProfit, totalUnsoldStockCashGain } =
            await calculateRealizedProfitAndUnsoldStocksCashGainForClosePosition(
              order.units,
              brokerOrderDetails.executedPrice,
              postnId
            );
          await create_user_activity(
            `Calculated totalRealizedProfit: ${totalRealizedProfit} & totalUnsoldStockCashGain: ${totalUnsoldStockCashGain} for current order ${order.id}`,
            order.userId,
            orderObject.order_ladder_id,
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
                convertToCurrency(ladderDetails.actual_brokerage_cost) +
                brokerage;
              const ladder_tax_details =
                convertToCurrency(ladderDetails.total_tax_cost) +
                tax_details.total;

              const cashGain = await calculateCashGain(
                -units,
                brokerOrderDetails.executedPrice
              );

              const newCashGain =
                convertToCurrency(ladderDetails.lad_cash_gain) + cashGain;
              await dd_ladders_implementation.update(
                {
                  lad_cash_gain: newCashGain,
                  lad_cash_left:
                    convertToCurrency(ladderDetails.lad_cash_allocated) + newCashGain,
                  lad_current_quantity: 0,
                  actual_brokerage_cost: convertToCurrency(ladderDetails.actual_brokerage_cost) + convertToCurrency(brokerOrderDetails.brokerage),
                  total_tax_cost: convertToCurrency(ladderDetails.total_tax_cost) + convertToCurrency(brokerOrderDetails.otherCharges),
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
            cashGain,
            brokerOrderDetails
          );
          await updateAccountPerformanceParameters(
            orderObject,
            totalRealizedProfit
          );
          await updateAccountCalculatedValuesParameters(
            orderObject,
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
            `Position closed, position ID: ${orderObject.order_position_id}.`,
            orderObject.order_user_id,
            null,
            {},
            "Calculate Details",
            1,
            null,
            res
          );
        }
      } else {
        continue;
      }
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  // return isSellOrderExecuted;
};
const executeClosePositionSellOrderForRealTrading = async (
  res,
  order,
  orderObject,
  brokerOrderDetails,
  isInitialBuy
) => {
  try {
    if (orderObject.order_follow_up == "NO_FOLLOW_UP") {
      const { order_position_id: postnId } = orderObject;
      if (brokerOrderDetails.status == "Executed") {
        const time = Date.now();
        const brokerageCalculator = new BrokerageCalculator("Angel one");
        await brokerageCalculator.loadBrokerDetails();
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
          { where: { order_id: orderObject.order_id } }
        );
        await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);

        let type = `SELL Trade Execute`;
        let jsonData = {};
        jsonData.trade_exe_price = convertToCurrency(
          brokerOrderDetails.executedPrice
        );
        jsonData.ticketNumber = order.id;
        jsonData.sellQuantity = order.units;

        await create_user_activity(
          `${orderObject.order_stock_name} (${orderObject.order_exchange}) SELL Order Executed For close position: ${postnId}`,
          order.userId,
          orderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        const cashGain = convertToCurrency(brokerOrderDetails.cashGain);
        await create_user_activity(
          `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
          order.userId,
          orderObject.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const { totalRealizedProfit, totalUnsoldStockCashGain } =
          await calculateRealizedProfitAndUnsoldStocksCashGainForClosePosition(
            order.units,
            brokerOrderDetails.executedPrice,
            postnId
          );
        await create_user_activity(
          `Calculated totalRealizedProfit: ${totalRealizedProfit} & totalUnsoldStockCashGain: ${totalUnsoldStockCashGain} for current order ${order.id}`,
          order.userId,
          orderObject.order_ladder_id,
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

        for (const ladderDetails of laders) {
          try {
            const units = Math.abs(ladderDetails.lad_current_quantity);

            const cashGain = await calculateCashGain(
              -units,
              brokerOrderDetails.executedPrice
            );

            const newCashGain =
              convertToCurrency(ladderDetails.lad_cash_gain) + cashGain;
            await dd_ladders_implementation.update(
              {
                lad_cash_gain: newCashGain,
                lad_cash_left:
                  convertToCurrency(ladderDetails.lad_cash_allocated) + newCashGain,
                lad_current_quantity: 0,
                actual_brokerage_cost: convertToCurrency(ladderDetails.actual_brokerage_cost) + convertToCurrency(brokerOrderDetails.brokerage),
                total_tax_cost: convertToCurrency(ladderDetails.total_tax_cost) + convertToCurrency(brokerOrderDetails.otherCharges),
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
          cashGain,
          brokerOrderDetails
        );
        await updateAccountPerformanceParameters(
          orderObject,
          totalRealizedProfit
        );
        await updateAccountCalculatedValuesParameters(
          orderObject,
          totalUnsoldStockCashGain,
          null
        );
        await updateOrderPerformanceParameters(
          order.id,
          totalRealizedProfit,
          0,
          res
        );
        const currentTime = new Date();
        await dd_ladders_implementation.update(
          {
            lad_deleted: 1,
            lad_status: "INACTIVE",
            lad_inactivate_time: currentTime,
            lad_delete_time: currentTime,
          },
          {
            where: {
              lad_position_id: orderObject.order_position_id,
              lad_status: "ACTIVE",
              lad_deleted: 0,
              isDeleteLadImp: false,
            },
          }
        );

        await create_user_activity(
          `Position closed, position ID: ${orderObject.order_position_id}.`,
          orderObject.order_user_id,
          null,
          {},
          "Calculate Details",
          1,
          null,
          res
        );

        const cashHoldingOrderToCancel = await dd_orders.findOne({
          where: {
            order_status: "OPEN",
            order_user_id: order.userId,
            order_ladder_id: orderObject.order_ladder_id,
            order_follow_up: "Cash_holding_order",
            isDeletedOrders: false,
          },
          order: [["createdAt", "DESC"]],
          raw: true,
        });

        if (cashHoldingOrderToCancel) {
          await cancelGTTRealOrder(cashHoldingOrderToCancel);
        }

        await create_user_activity(
          `Position closed, position ID: ${orderObject.order_position_id}.`,
          orderObject.order_user_id,
          null,
          {},
          "Calculate Details",
          1,
          null,
          res
        );
      }
    }
  } catch (error) {
    throw error;
  }
};

const calculateExtraCashForPartialBuyAndSellOrder = async (
  cashGainForCurrentOrder,
  orderId,
  ladderId,
  currentFutureStockToBuy,
  res
) => {
  try {
    const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
      attributes: [
        "lad_last_trade_order_price",
        "lad_step_size",
        "lad_default_buy_sell_quantity",
        "lad_cash_allocated",
        "lad_cash_gain",
      ],
      raw: true,
    });
    const orderDetails = await dd_orders.findByPk(orderId, {
      attributes: [
        "order_open_price",
        "order_user_id",
        "previous_ladder_order_id",
        "order_type",
        "order_units",
      ],
      raw: true,
    });

    const newOrderSize = ladderDetails.lad_default_buy_sell_quantity;
    const newStepSize = ladderDetails.lad_step_size;

    let extraCashGeneratedForCurrentOrder = 0;
    if (
      Math.abs(convertToUnits(orderDetails.order_units)) !==
      convertToUnits(ladderDetails.lad_default_buy_sell_quantity)
    ) {
      const cash_left =
        convertToCurrency(ladderDetails.lad_cash_allocated) +
        convertToCurrency(ladderDetails.lad_cash_gain) +
        convertToCurrency(cashGainForCurrentOrder);
      const cashNeededForCurrentOrder = calculateCashNeededForPartialOrder(
        orderDetails,
        currentFutureStockToBuy
      );
      extraCashGeneratedForCurrentOrder = cash_left - cashNeededForCurrentOrder;
    } else {
      extraCashGeneratedForCurrentOrder =
        (Math.pow(ladderDetails.lad_last_trade_order_price, 2) -
          Math.pow(orderDetails.order_open_price, 2)) *
        (newOrderSize / (2 * newStepSize)) +
        cashGainForCurrentOrder;
    }

    console.log(
      "extraCashGeneratedForCurrentOrder ",
      extraCashGeneratedForCurrentOrder
    );
    await create_user_activity(
      `Extra cash generated: ${extraCashGeneratedForCurrentOrder} for partial order ${orderId}.`,
      orderDetails.order_user_id,
      ladderId,
      {},
      "Create Ladder",
      2,
      null,
      res
    );

    return extraCashGeneratedForCurrentOrder;
  } catch (error) {
    throw error;
  }
};

const calculateCashNeededForPartialOrder = (
  orderDetails,
  stockToBuyInFuture
) => {
  const cashNeededForCurrentOrder =
    (convertToCurrency(orderDetails.order_open_price) / 2) * stockToBuyInFuture;
  return cashNeededForCurrentOrder;
};

const checkPartialOrderReachedToTheirExecutedPrice = async (userId, res) => {
  let checkPartialOrderExecuted = false;
  try {
    const ladders = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_deleted: 0,
        isDeleteLadImp: false,
        lad_status: "ACTIVE",
      },
      raw: true,
    });
    for (const ladder of ladders) {
      const ladderId = ladder.lad_id;
      const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
        raw: true,
      });

      const partialOrderDetails = await dd_orders.findOne({
        where: {
          order_user_id: userId,
          order_ladder_id: ladderId,
          order_follow_up: "PARTIAL_NO_FOLLOW_UP",
          order_status: "OPEN",
          isDeletedOrders: false,
        },
        raw: true,
      });

      if (partialOrderDetails) {
        const order = {
          id: partialOrderDetails.order_id,
          units: partialOrderDetails.order_units,
          price: partialOrderDetails.order_open_price,
          productType: "LIMIT",
          orderType: partialOrderDetails.order_type,
          tickerId: ladderDetails.lad_ticker_id,
          userId: userId,
          tradingMode: ladderDetails.lad_trading_mode,
        };

        const brokerOrderDetails = await simulatedBroker(order);
        const stm = new Stm();
        if (
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "SELL"
        ) {
          console.log("Is Executed Partial sell order");

          let type = `SELL Trade Execute`;
          let jsonData = {};

          const trade = await dd_trades.findOne({
            where: {
              trade_ladder_id: partialOrderDetails.order_ladder_id,
              trade_status: "UNSETTLED",
            },
            order: [["createdAt", "DESC"]],
            raw: true,
          });

          const purchasePrice = trade.trade_execution_price;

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

          const orderDetails = await dd_orders.findByPk(
            partialOrderDetails.order_id,
            {
              raw: true,
            }
          );

          await create_user_activity(
            `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) Partial Sell Order Executed.`,
            order.userId,
            orderDetails.order_ladder_id,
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

          const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
            order.price,
            ladderDetails.lad_default_buy_sell_quantity,
            ladderDetails.lad_step_size,
            order.units,
            ladderDetails.future_stock_to_buy,
          );

          await create_user_activity(
            `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
            order.userId,
            partialOrderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
            ladderDetails,
            brokerOrderDetails.executedUnits,
            currentFutureStockToBuy
          );

          await create_user_activity(
            `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
            order.userId,
            partialOrderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const extraCashGenerated = stm.calculateExtraCashGenerated(
            ladderDetails.lad_cash_needed,
            cashGain,
            cashNeededForCurrentOrder
          );

          await create_user_activity(
            `Extra cash generated for initial order ${order.id
            } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
            order.userId,
            partialOrderDetails.order_ladder_id,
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
              partialOrderDetails.order_ladder_id,
              extraCashGenerated,
              res
            );

          await updateOrderTradesParameters(
            partialOrderDetails.order_id,
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice
          );

          console.log("realizedProfit", totalRealizedProfit);

          await updateOrdersTradePerformanceParameters(
            partialOrderDetails.order_id,
            totalRealizedProfit,
            res
          );
          const orderTradeData = await updateOrdersTradeRelationParameters(
            partialOrderDetails.order_id,
            null,
            partialOrderDetails.order_ladder_id,
            null,
            res
          );

          await updateOrderStatusParameters(
            partialOrderDetails.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            brokerOrderDetails.executedPrice,
            partialOrderDetails.order_lad_current_quantity,
            orderTradeData.trade_total_units, //total trade units
            orderTradeData.ot_order_closed_units,
            orderTradeData.ot_trade_units,
            res,
            false,
            cashNeededForCurrentOrder
          );
          await updateBrokerageAndTaxesInOrder(brokerOrderDetails, partialOrderDetails.order_id, partialOrderDetails);
          await updateNumberOfTradesCountOfLadder(
            partialOrderDetails.order_ladder_id
          );
          await updateOrderPerformanceParameters(
            partialOrderDetails.order_id,
            totalRealizedProfit,
            extraCashGenerated,
            res
          );

          const previousTradeId = await findPreviousTradeId(
            partialOrderDetails.order_ladder_id,
            partialOrderDetails.order_user_id,
            res
          );

          const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed)
          const differenceInPrevAndCurrentcashNeededOfALadder =
            cashNeededForCurrentOrder - cashNeededForPreviousOrder;

          await updateLadderStatusParameters(
            partialOrderDetails.order_ladder_id,
            cashGain,
            brokerOrderDetails.executedPrice,
            partialOrderDetails.order_units,
            true,
            partialOrderDetails.order_open_price,
            cashNeededForCurrentOrder,
            res,
            brokerOrderDetails,
            currentFutureStockToBuy
          );

          await updateLadderRelationParameters(
            partialOrderDetails.order_ladder_id,
            previousTradeId,
            null,
            res
          );

          await updateLadderPerformanceParameters(
            partialOrderDetails.order_ladder_id,
            extraCashGenerated,
            totalRealizedProfit,
            res
          );

          await updateLadderCalculatedParameters(
            partialOrderDetails.order_ladder_id,
            totalUnsoldStockCashGain,
            res
          );

          await updateOrdersTradeRelationParameters(
            partialOrderDetails.order_id,
            previousTradeId,
            null,
            null,
            res
          );

          await updateLadderRecentOrderAndPrevNextParameters(
            partialOrderDetails.order_ladder_id,
            partialOrderDetails.order_id
          );

          const positionDetails = await createOrUpdatePosition(
            cashGain,
            brokerOrderDetails.executedUnits,
            totalRealizedProfit,
            extraCashGenerated,
            partialOrderDetails,
            totalUnsoldStockCashGain,
            res,
            brokerOrderDetails
          );

          await updateAccountPerformanceParameters(
            partialOrderDetails,
            totalRealizedProfit,
            extraCashGenerated
          );

          const accountUpdateObj = {
            oldLadderCashLeft: ladderDetails.lad_cash_left,
            cashGain: cashGain,
            ladderAllocatedCash: ladderDetails.lad_cash_allocated,
            ladderOldCashGain: ladderDetails.lad_cash_gain,
          }

          await updateAccountCalculatedValuesParameters(
            partialOrderDetails,
            totalUnsoldStockCashGain,
            differenceInPrevAndCurrentcashNeededOfALadder,
            accountUpdateObj
          );

          await updateTradeRelationParameters(
            previousTradeId,
            positionDetails.postn_id,
            res
          );

          await updateCumulativeExtraCashGenerated(
            partialOrderDetails.order_ladder_id,
            partialOrderDetails.order_id,
            userId,
            res
          );

          // find buy order
          const buyOrderDetails = await dd_orders.findOne({
            where: {
              order_ladder_id: partialOrderDetails.order_ladder_id,
              previous_ladder_order_id:
                partialOrderDetails.previous_ladder_order_id,
              order_type: "BUY",
              order_status: "OPEN",
              isDeletedOrders: false,
            },
            raw: true,
          });

          await cancelSimulatedOrder(buyOrderDetails.order_id, res);


          const buyOrderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: buyOrderDetails.order_ladder_name,
            order_user_id: userId,
            order_position_id: buyOrderDetails.order_position_id,
            order_ladder_id: buyOrderDetails.order_ladder_id,
            order_automated: 1,
            order_open_price: ladder.lad_last_trade_order_price,
            order_trading_mode: buyOrderDetails.order_trading_mode,
            order_units: Math.abs(
              convertToUnits(brokerOrderDetails.executedUnits)
            ),
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: buyOrderDetails.order_exchange,
            order_ticker_id: buyOrderDetails.order_ticker_id,
            order_stock_name: buyOrderDetails.order_stock_name,
            previous_ladder_order_id: buyOrderDetails.previous_ladder_order_id,
            cumulative_executed_orders:
              orderDetails.cumulative_executed_orders + 1 || 0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
          };
          const buyOrder = await createOrder(
            buyOrderObject,
            orderDetails.order_trading_mode
          );
          await create_user_activity(
            `${buyOrder.createOrderList[0].order_stock_name} (${buyOrder.createOrderList[0].order_exchange}) Buy Order Created. ${buyOrder.createOrderList[0].order_id}`,
            buyOrder.createOrderList[0].order_user_id,
            buyOrder.createOrderList[0].order_ladder_id,
            {
              buy_entry: convertToCurrency(
                buyOrder.createOrderList[0].order_open_price
              ),
              buyQuantity: convertToUnits(
                buyOrder.createOrderList[0].order_units
              ),
            },
            `Open Order`,
            1,
            null,
            res
          );
          const ladderData = await dd_ladders_implementation.findByPk(
            buyOrderDetails.order_ladder_id,
            { raw: true }
          );
          const updatedPreviousTradeId = await findPreviousTradeId(
            ladderData.lad_id,
            userId,
            res
          );
          await createBuyOrderTradeRelation(
            buyOrder,
            ladderData,
            updatedPreviousTradeId,
            res
          );
        } else if (
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "BUY"
        ) {
          let type = `BUY Trade Execute`;
          let jsonData = {};

          jsonData.trade_exe_price = convertToCurrency(
            brokerOrderDetails.executedPrice
          );
          jsonData.ticketNumber = order.id;
          jsonData.buyQuantity = order.units;

          const orderDetails = await dd_orders.findByPk(
            partialOrderDetails.order_id,
            {
              raw: true,
            }
          );

          await create_user_activity(
            `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) Partial BUY Order Executed.`,
            order.userId,
            partialOrderDetails.order_ladder_id,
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
            partialOrderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
            order.price,
            ladderDetails.lad_default_buy_sell_quantity,
            ladderDetails.lad_step_size,
            order.units,
            ladderDetails.future_stock_to_buy,
          );

          await create_user_activity(
            `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
            order.userId,
            partialOrderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
            ladderDetails,
            brokerOrderDetails.executedUnits,
            currentFutureStockToBuy
          );

          await create_user_activity(
            `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
            order.userId,
            partialOrderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const extraCashGenerated = stm.calculateExtraCashGenerated(
            ladderDetails.lad_cash_needed,
            cashGain,
            cashNeededForCurrentOrder
          );

          await create_user_activity(
            `Extra cash generated for partial order ${order.id
            } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
            order.userId,
            partialOrderDetails.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          await updateOrdersTradeStatusParameters(
            partialOrderDetails.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            "BUY",
            brokerOrderDetails.executedPrice,
            res
          );
          await updateOrdersTradePerformanceParameters(
            partialOrderDetails.order_id,
            null,
            res
          );
          const orderTradeData = await updateOrdersTradeRelationParameters(
            partialOrderDetails.order_id,
            null,
            partialOrderDetails.order_ladder_id,
            null,
            res
          );

          await updateOrderStatusParameters(
            partialOrderDetails.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            brokerOrderDetails.executedPrice,
            partialOrderDetails.order_lad_current_quantity,
            orderTradeData.trade_total_units, //total trade units
            orderTradeData.ot_order_closed_units,
            orderTradeData.ot_trade_units,
            res,
            false,
            cashNeededForCurrentOrder
          );

          await updateNumberOfTradesCountOfLadder(
            partialOrderDetails.order_ladder_id
          );

          await updateOrderPerformanceParameters(
            partialOrderDetails.order_id,
            null,
            extraCashGenerated,
            res
          );

          const createdTradeDetails = await createTrade(
            partialOrderDetails.order_id,
            cashGain,
            0,
            extraCashGenerated,
            res
          );

          await create_user_activity(
            `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
            order.userId,
            partialOrderDetails.order_ladder_id,
            {},
            "Trade created",
            2,
            null,
            res
          );

          const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
          const differenceInPrevAndCurrentcashNeededOfALadder =
            cashNeededForCurrentOrder - cashNeededForPreviousOrder;
          if (createdTradeDetails.status == true) {
            await updateLadderStatusParameters(
              createdTradeDetails.data.trade_ladder_id,
              cashGain,
              createdTradeDetails.data.trade_execution_price,
              createdTradeDetails.data.trade_total_units,
              true,
              partialOrderDetails.order_open_price,
              cashNeededForCurrentOrder,
              res,
              brokerOrderDetails,
              currentFutureStockToBuy
            );

            await updateLadderRelationParameters(
              createdTradeDetails.data.trade_ladder_id,
              createdTradeDetails.data.trade_id,
              null,
              res
            );

            await updateLadderPerformanceParameters(
              partialOrderDetails.order_ladder_id,
              extraCashGenerated,
              null,
              res
            );

            await updateLadderCalculatedParameters(
              partialOrderDetails.order_ladder_id,
              cashGain,
              res
            );

            await updateOrdersTradeRelationParameters(
              partialOrderDetails.order_id,
              createdTradeDetails.data.trade_id,
              null,
              null,
              res
            );
          }

          await updateLadderRecentOrderAndPrevNextParameters(
            partialOrderDetails.order_ladder_id,
            partialOrderDetails.order_id
          );

          const positionDetails = await createOrUpdatePosition(
            cashGain,
            brokerOrderDetails.executedUnits,
            0,
            extraCashGenerated,
            partialOrderDetails,
            cashGain,
            res,
            brokerOrderDetails
          );

          await updateAccountPerformanceParameters(
            partialOrderDetails,
            0,
            extraCashGenerated
          );
          const accountUpdateObj = {
            oldLadderCashLeft: ladderDetails.lad_cash_left,
            cashGain: cashGain,
            ladderAllocatedCash: ladderDetails.lad_cash_allocated,
            ladderOldCashGain: ladderDetails.lad_cash_gain,
          }
          await updateAccountCalculatedValuesParameters(
            partialOrderDetails,
            cashGain,
            differenceInPrevAndCurrentcashNeededOfALadder,
            accountUpdateObj
          );

          await updateCumulativeExtraCashGenerated(
            partialOrderDetails.order_ladder_id,
            partialOrderDetails.order_id,
            userId,
            res
          );

          const sellOrderDetails = await dd_orders.findOne({
            where: {
              order_ladder_id: partialOrderDetails.order_ladder_id,
              previous_ladder_order_id: orderDetails.previous_ladder_order_id,
              order_type: "SELL",
              order_status: "OPEN",
              isDeletedOrders: false,
              order_follow_up: "Buy&Sell"
            },
            raw: true,
          });

          await cancelSimulatedOrder(sellOrderDetails.order_id, res);

          const sellOrderObject = {
            order_type: "SELL",
            order_status: "OPEN",
            order_ladder_name: sellOrderDetails.order_ladder_name,
            order_user_id: userId,
            order_position_id: sellOrderDetails.order_position_id,
            order_ladder_id: sellOrderDetails.order_ladder_id,
            order_automated: 1,
            order_open_price: ladder.lad_last_trade_order_price,
            order_trading_mode: sellOrderDetails.order_trading_mode,
            order_units: -convertToUnits(brokerOrderDetails.executedUnits),
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: sellOrderDetails.order_exchange,
            order_ticker_id: sellOrderDetails.order_ticker_id,
            order_stock_name: sellOrderDetails.order_stock_name,
            previous_ladder_order_id: sellOrderDetails.previous_ladder_order_id,
            cumulative_executed_orders:
              partialOrderDetails.cumulative_executed_orders + 1 || 0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
          };

          const sellOrder = await createOrder(
            sellOrderObject,
            orderDetails.order_trading_mode
          );
          await create_user_activity(
            `${sellOrder.createOrderList[0].order_stock_name} (${sellOrder.createOrderList[0].order_exchange}) Sell Order Created. ${sellOrder.createOrderList[0].order_id}`,
            sellOrder.createOrderList[0].order_user_id,
            sellOrder.createOrderList[0].order_ladder_id,
            {
              sell_entry: convertToCurrency(
                sellOrder.createOrderList[0].order_open_price
              ),
              sellQuantity: convertToUnits(
                sellOrder.createOrderList[0].order_units
              ),
            },
            `Open Order`,
            1,
            null,
            res
          );
          const ladderData = await dd_ladders_implementation.findByPk(
            sellOrderDetails.order_ladder_id,
            { raw: true }
          );
          const previousTradeId = await findPreviousTradeId(
            ladderData.lad_id,
            userId,
            res
          );
          await createSellOrderTradeRelation(
            sellOrder,
            ladderData,
            previousTradeId,
            res
          );
        }
      }
    }
  } catch (error) {
    throw error;
  }
  return checkPartialOrderExecuted;
};

const updateLadderRecentOrderAndPrevNextParameters = async (
  ladderId,
  orderId
) => {
  const ladderDetails = await dd_ladders_implementation.findByPk(ladderId);

  if (ladderDetails.lad_recent_order_id != null) {
    const updateOrderData = {};
    updateOrderData.next_ladder_order_id = null;

    await dd_orders.update(updateOrderData, {
      where: { order_id: orderId },
    });

    await dd_orders.update(
      {
        next_ladder_order_id: orderId,
      },
      {
        where: { order_id: ladderDetails.lad_recent_order_id },
      }
    );

    const updateData = {};
    updateData.lad_recent_order_id = orderId;

    await dd_ladders_implementation.update(updateData, {
      where: { lad_id: ladderId },
    });
  } else {
    const updateOrderData = {};
    updateOrderData.next_ladder_order_id = null;

    await dd_orders.update(updateOrderData, {
      where: { order_id: orderId },
    });

    const updateData = {};
    updateData.lad_recent_order_id = orderId;

    await dd_ladders_implementation.update(updateData, {
      where: { lad_id: ladderId },
    });
  }
};

const checkRecentTradeUnitWithSellOrderUnits = async (
  orderObject,
  ladderDetails,
  userId,
  price,
  ladder_id,
  res
) => {
  const sellOrderInitialUnits = -orderObject.order_units;
  let currentExecutedUnits = 0;
  let isSellOrderExecuted = false;
  let previousTradeId = null;
  let currSellOrderUnits = -orderObject.order_units;

  const trade = await dd_trades.findOne({
    where: {
      trade_id: ladderDetails.lad_recent_trade_id,
    },
  });

  let tradeUnits = trade.trade_unsettled_trade_units;

  if (
    trade.trade_unsettled_trade_units < -orderObject.order_units &&
    price >= orderObject.order_open_price
  ) {
    while (tradeUnits <= currSellOrderUnits) {
      let updateOrderObj = {
        order_units: -tradeUnits,
      };

      await dd_orders.update(updateOrderObj, {
        where: { order_id: orderObject.order_id },
      });
      orderObject.order_units = -tradeUnits;

      const order = {
        units: orderObject.order_units,
        price: orderObject.order_open_price,
        productType: "LIMIT",
        orderType: orderObject.order_type,
        tickerId: orderObject.order_ticker_id,
        userId: orderObject.order_user_id,
        tradingMode: ladderDetails.lad_trading_mode,
      };

      const brokerOrderDetails = await simulatedBroker(order);

      currentExecutedUnits =
        currentExecutedUnits - brokerOrderDetails.executedUnits;

      if (
        brokerOrderDetails.status == "Executed" &&
        brokerOrderDetails.orderType == "SELL"
      ) {
        let type = `SELL Trade Execute`;
        let jsonData = {};

        const trade = await dd_trades.findOne({
          where: {
            trade_ladder_id: orderObject.order_ladder_id,
            trade_status: "UNSETTLED",
          },
          order: [["createdAt", "DESC"]],
          raw: true,
        });

        const purchasePrice = trade.trade_execution_price;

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

        const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
          raw: true,
        });

        await create_user_activity(
          `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) Sell Order Executed.`,
          order.userId,
          orderObject.order_ladder_id,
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

        const extraCashGenerated = await calculateNewExtraCashGenerated(
          cashGain,
          orderObject.order_id,
          orderObject.order_ladder_id,
          res
        );

        const { totalRealizedProfit, totalUnsoldStockCashGain } =
          await calculateRealizedProfitAndUnsoldStocksCashGain(
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice,
            orderObject.order_ladder_id,
            extraCashGenerated,
            res
          );

        await updateOrderTradesParameters(
          orderObject.order_id,
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );

        await updateOrdersTradePerformanceParameters(
          orderObject.order_id,
          totalRealizedProfit,
          res
        );

        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          null,
          orderObject.order_ladder_id,
          null,
          res
        );

        await updateOrderStatusParameters(
          orderObject.order_id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          cashGain,
          brokerOrderDetails.executedPrice,
          res
        );
        await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
        await updateOrderPerformanceParameters(
          orderObject.order_id,
          totalRealizedProfit,
          extraCashGenerated,
          res
        );

        previousTradeId = await findPreviousTradeId(
          orderObject.order_ladder_id,
          orderObject.order_user_id,
          res
        );

        const cashNeededForCurrentOrder =
          await calculateCashNeededForCurrentOrder(orderObject, ladderDetails);
        const cashNeededForPreviousOrder =
          await calculateCashNeededForPreviousOrder(ladderDetails);
        const differenceInPrevAndCurrentcashNeededOfALadder =
          cashNeededForCurrentOrder - cashNeededForPreviousOrder;

        await updateLadderStatusParameters(
          orderObject.order_ladder_id,
          cashGain,
          brokerOrderDetails.executedPrice,
          orderObject.order_units,
          true,
          orderObject.order_open_price,
          cashNeededForCurrentOrder,
          res,
          brokerOrderDetails
        );

        await updateLadderRelationParameters(
          orderObject.order_ladder_id,
          previousTradeId,
          null,
          res
        );

        await updateLadderPerformanceParameters(
          orderObject.order_ladder_id,
          extraCashGenerated,
          totalRealizedProfit,
          res
        );

        await updateLadderCalculatedParameters(
          orderObject.order_ladder_id,
          totalUnsoldStockCashGain,
          res
        );

        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          previousTradeId,
          null,
          null,
          res
        );

        await updateLadderRecentOrderAndPrevNextParameters(
          orderObject.order_ladder_id,
          orderObject.order_id
        );

        const positionDetails = await createOrUpdatePosition(
          cashGain,
          brokerOrderDetails.executedUnits,
          totalRealizedProfit,
          extraCashGenerated,
          orderObject,
          totalUnsoldStockCashGain,
          res,
          brokerOrderDetails
        );

        await updateAccountPerformanceParameters(
          orderObject,
          totalRealizedProfit,
          extraCashGenerated
        );

        await updateAccountCalculatedValuesParameters(
          orderObject,
          totalUnsoldStockCashGain,
          differenceInPrevAndCurrentcashNeededOfALadder
        );

        await updateTradeRelationParameters(
          previousTradeId,
          positionDetails.postn_id,
          res
        );
      }

      const currLadderDetails = await dd_ladders_implementation.findByPk(
        ladder_id,
        {
          raw: true,
        }
      );

      const currTrade = await dd_trades.findOne({
        where: {
          trade_id: currLadderDetails.lad_recent_trade_id,
        },
      });

      currSellOrderUnits = currSellOrderUnits - tradeUnits;
      tradeUnits = currTrade.trade_unsettled_trade_units;
    }

    if (currSellOrderUnits > 0) {
      let updateOrderObj = {
        order_units: -currSellOrderUnits,
      };

      await dd_orders.update(updateOrderObj, {
        where: { order_id: orderObject.order_id },
      });
      orderObject.order_units = -currSellOrderUnits;

      const order = {
        units: orderObject.order_units,
        price: orderObject.order_open_price,
        productType: "LIMIT",
        orderType: orderObject.order_type,
        tickerId: orderObject.order_ticker_id,
        userId: orderObject.order_user_id,
        tradingMode: ladderDetails.lad_trading_mode,
      };

      const brokerOrderDetails = await simulatedBroker(order);

      currentExecutedUnits =
        currentExecutedUnits - brokerOrderDetails.executedUnits;

      if (
        brokerOrderDetails.status == "Executed" &&
        brokerOrderDetails.orderType == "SELL"
      ) {
        let type = `SELL Trade Execute`;
        let jsonData = {};

        const trade = await dd_trades.findOne({
          where: {
            trade_ladder_id: orderObject.order_ladder_id,
            trade_status: "UNSETTLED",
          },
          order: [["createdAt", "DESC"]],
          raw: true,
        });

        const purchasePrice = trade.trade_execution_price;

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
        const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
          raw: true,
        });

        await create_user_activity(
          `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) Sell Order Executed.`,
          order.userId,
          orderObject.order_ladder_id,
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

        const extraCashGenerated = await calculateNewExtraCashGenerated(
          cashGain,
          orderObject.order_id,
          orderObject.order_ladder_id,
          res
        );

        const { totalRealizedProfit, totalUnsoldStockCashGain } =
          await calculateRealizedProfitAndUnsoldStocksCashGain(
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice,
            orderObject.order_ladder_id,
            extraCashGenerated,
            res
          );

        await updateOrderTradesParameters(
          orderObject.order_id,
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );

        await updateOrdersTradePerformanceParameters(
          orderObject.order_id,
          totalRealizedProfit,
          res
        );

        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          null,
          orderObject.order_ladder_id,
          null,
          res
        );

        await updateOrderStatusParameters(
          orderObject.order_id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          cashGain,
          brokerOrderDetails.executedPrice,
          res
        );
        await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
        await updateOrderPerformanceParameters(
          orderObject.order_id,
          totalRealizedProfit,
          extraCashGenerated,
          res
        );

        previousTradeId = await findPreviousTradeId(
          orderObject.order_ladder_id,
          orderObject.order_user_id,
          res
        );

        const cashNeededForCurrentOrder =
          await calculateCashNeededForCurrentOrder(orderObject, ladderDetails);
        const cashNeededForPreviousOrder =
          await calculateCashNeededForPreviousOrder(ladderDetails);
        const differenceInPrevAndCurrentcashNeededOfALadder =
          cashNeededForCurrentOrder - cashNeededForPreviousOrder;

        await updateLadderStatusParameters(
          orderObject.order_ladder_id,
          cashGain,
          brokerOrderDetails.executedPrice,
          orderObject.order_units,
          true,
          orderObject.order_open_price,
          cashNeededForCurrentOrder,
          res,
          brokerOrderDetails
        );

        await updateLadderRelationParameters(
          orderObject.order_ladder_id,
          previousTradeId,
          null,
          res
        );

        await updateLadderPerformanceParameters(
          orderObject.order_ladder_id,
          extraCashGenerated,
          totalRealizedProfit,
          res
        );

        await updateLadderCalculatedParameters(
          orderObject.order_ladder_id,
          totalUnsoldStockCashGain,
          res
        );

        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          previousTradeId,
          null,
          null,
          res
        );

        await updateLadderRecentOrderAndPrevNextParameters(
          orderObject.order_ladder_id,
          orderObject.order_id
        );

        const positionDetails = await createOrUpdatePosition(
          cashGain,
          brokerOrderDetails.executedUnits,
          totalRealizedProfit,
          extraCashGenerated,
          orderObject,
          totalUnsoldStockCashGain,
          res,
          brokerOrderDetails
        );

        await updateAccountPerformanceParameters(
          orderObject,
          totalRealizedProfit,
          extraCashGenerated
        );

        await updateAccountCalculatedValuesParameters(
          orderObject,
          totalUnsoldStockCashGain,
          differenceInPrevAndCurrentcashNeededOfALadder
        );

        await updateTradeRelationParameters(
          previousTradeId,
          positionDetails.postn_id,
          res
        );
      }
    }

    const previousOrders = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_ladder_id: ladderDetails.lad_id,
        order_status: "OPEN",
        order_follow_up: "Buy&Sell",
        [Op.or]: [{ order_type: "BUY" }, { order_type: "SELL" }],
      },
    });

    for (let order of previousOrders) {
      await cancelSimulatedOrder(order.order_id, res);
    }

    let ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
      orderObject.order_ladder_id
    );
    const ladderStepSize = await fetchLadderStepSize(
      orderObject.order_ladder_id
    );

    const lad_last_trade_order_price = ladderDetails.lad_last_trade_order_price;

    const ladderOpenOrderDetails = {
      sellPrice: ladderStepSize + convertToCurrency(lad_last_trade_order_price),
      buyPrice: convertToCurrency(lad_last_trade_order_price) - ladderStepSize,
      buyQty: ladderDefaultBuySellQty,
      sellQty: -ladderDefaultBuySellQty,
    };

    await updateCumulativeExtraCashGenerated(
      orderObject.order_ladder_id,
      orderObject.order_id,
      userId,
      res
    );

    console.log("ladderDefaultBuySellQty", ladderDefaultBuySellQty);

    // const orderValidationDetails = await handleLimitOrdersValidations(
    //   orderObject.order_id,
    //   orderObject.order_user_id,
    //   ladderOpenOrderDetails.buyPrice,
    //   ladderOpenOrderDetails.buyQty,
    //   ladderOpenOrderDetails.sellPrice,
    //   ladderOpenOrderDetails.sellQty,
    //   res
    // );

    // await handleLimitOrders(
    //   orderObject.order_id,
    //   orderObject.order_user_id,
    //   previousTradeId,
    //   ladderOpenOrderDetails.buyPrice,
    //   ladderOpenOrderDetails.buyQty,
    //   ladderOpenOrderDetails.sellPrice,
    //   ladderOpenOrderDetails.sellQty,
    //   orderValidationDetails.tradesToSettle,
    //   res
    // );

    const sellOrderObject = {
      order_type: "SELL",
      order_status: "OPEN",
      order_ladder_name: ladderDetails.lad_name,
      order_user_id: userId,
      order_position_id: ladderDetails.lad_position_id,
      order_ladder_id: ladderDetails.lad_id,
      order_automated: 1,
      order_open_price: ladderOpenOrderDetails.sellPrice,
      order_trading_mode: ladderDetails.lad_trading_mode,
      order_units: ladderOpenOrderDetails.sellQty,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: ladderDetails.lad_ticker,
      previous_ladder_order_id: orderObject.order_id,
    };

    const sellOrderDetails = await createOrder(
      sellOrderObject,
      sellOrderObject.order_trading_mode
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
      order_ladder_name: ladderDetails.lad_name,
      order_user_id: userId,
      order_position_id: ladderDetails.lad_position_id,
      order_ladder_id: ladderDetails.lad_id,
      order_automated: 1,
      order_open_price: ladderOpenOrderDetails.buyPrice,
      order_trading_mode: ladderDetails.lad_trading_mode,
      order_units: ladderOpenOrderDetails.buyQty,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: ladderDetails.lad_ticker,
      previous_ladder_order_id: orderObject.order_id,
    };

    const buyOrderDetails = await createOrder(
      buyOrderObject,
      buyOrderObject.order_trading_mode
    );
    type = `Open Order`;
    jsonData = {};
    jsonData.buy_entry = convertToCurrency(
      buyOrderDetails.createOrderList[0].order_open_price
    );
    jsonData.buyQuantity = convertToUnits(buyOrderObject.order_units);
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

    return {
      isSellOrderExecuted: true,
    };
  }

  return {
    isSellOrderExecuted,
  };
};

const executePartialNoFollowUpOrderForRealTrading = async (
  res,
  partialOrderDetails,
  ladderDetails,
  brokerOrderDetails,
  order,
  userId
) => {
  try {
    const stm = new Stm();
    if (
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "SELL"
    ) {
      let type = `SELL Trade Execute`;
      let jsonData = {};

      const trade = await dd_trades.findOne({
        where: {
          trade_ladder_id: partialOrderDetails.order_ladder_id,
          trade_status: "UNSETTLED",
        },
        order: [["createdAt", "DESC"]],
        raw: true,
      });

      const purchasePrice = trade.trade_execution_price;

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
        `${partialOrderDetails.order_id} ${partialOrderDetails.order_stock_name} (${partialOrderDetails.order_exchange}) Partial Sell Order Executed.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );

      const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

      await create_user_activity(
        `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
        order.price,
        ladderDetails.lad_default_buy_sell_quantity,
        ladderDetails.lad_step_size,
        order.units,
        ladderDetails.future_stock_to_buy,
      );


      await create_user_activity(
        `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
        ladderDetails,
        brokerOrderDetails.executedUnits,
        currentFutureStockToBuy
      );

      const extraCashGenerated = stm.calculateExtraCashGenerated(
        ladderDetails.lad_cash_needed,
        cashGain,
        cashNeededForCurrentOrder
      );


      await create_user_activity(
        `Extra cash generated for partial sell order ${order.id
        } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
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
          partialOrderDetails.order_ladder_id,
          extraCashGenerated,
          res
        );

      await create_user_activity(
        `Calculated totalRealizedProfit & totalUnsoldStockCashGain: ${totalRealizedProfit} & ${totalUnsoldStockCashGain}.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await updateOrderTradesParameters(
        partialOrderDetails.order_id,
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );

      await updateOrdersTradePerformanceParameters(
        partialOrderDetails.order_id,
        totalRealizedProfit,
        res
      );
      const orderTradeData = await updateOrdersTradeRelationParameters(
        partialOrderDetails.order_id,
        null,
        partialOrderDetails.order_ladder_id,
        null,
        res
      );

      await updateOrderStatusParameters(
        partialOrderDetails.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        partialOrderDetails.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
        res,
        false,
        cashNeededForCurrentOrder
      );

      await updateBrokerageAndTaxesInOrder(brokerOrderDetails, partialOrderDetails.order_id, partialOrderDetails);

      await updateNumberOfTradesCountOfLadder(
        partialOrderDetails.order_ladder_id
      );

      await updateOrderPerformanceParameters(
        partialOrderDetails.order_id,
        totalRealizedProfit,
        extraCashGenerated,
        res
      );

      const previousTradeId = await findPreviousTradeId(
        partialOrderDetails.order_ladder_id,
        partialOrderDetails.order_user_id,
        res
      );

      await create_user_activity(
        `Finding previousTradeId : ${previousTradeId}.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Fetch & Update",
        3,
        null,
        res
      );

      const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);

      await create_user_activity(
        `Calculate cash needed for previous order : ${cashNeededForPreviousOrder}.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const differenceInPrevAndCurrentcashNeededOfALadder =
        cashNeededForCurrentOrder - cashNeededForPreviousOrder;

      await updateLadderStatusParameters(
        partialOrderDetails.order_ladder_id,
        cashGain,
        brokerOrderDetails.executedPrice,
        partialOrderDetails.order_units,
        true,
        partialOrderDetails.order_open_price,
        cashNeededForCurrentOrder,
        res,
        brokerOrderDetails,
        currentFutureStockToBuy
      );

      await updateLadderRelationParameters(
        partialOrderDetails.order_ladder_id,
        previousTradeId,
        null,
        res
      );

      await updateLadderPerformanceParameters(
        partialOrderDetails.order_ladder_id,
        extraCashGenerated,
        totalRealizedProfit,
        res
      );

      await updateLadderCalculatedParameters(
        partialOrderDetails.order_ladder_id,
        totalUnsoldStockCashGain,
        res
      );

      await updateOrdersTradeRelationParameters(
        partialOrderDetails.order_id,
        previousTradeId,
        null,
        null,
        res
      );

      await updateLadderRecentOrderAndPrevNextParameters(
        partialOrderDetails.order_ladder_id,
        partialOrderDetails.order_id
      );

      const positionDetails = await createOrUpdatePosition(
        cashGain,
        brokerOrderDetails.executedUnits,
        totalRealizedProfit,
        extraCashGenerated,
        partialOrderDetails,
        totalUnsoldStockCashGain,
        res,
        brokerOrderDetails
      );

      await updateAccountPerformanceParameters(
        partialOrderDetails,
        totalRealizedProfit,
        extraCashGenerated
      );
      const accountUpdateObj = {
        oldLadderCashLeft: ladderDetails.lad_cash_left,
        cashGain: cashGain,
        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
        ladderOldCashGain: ladderDetails.lad_cash_gain,
      }
      await updateAccountCalculatedValuesParameters(
        partialOrderDetails,
        totalUnsoldStockCashGain,
        differenceInPrevAndCurrentcashNeededOfALadder,
        accountUpdateObj
      );

      await updateTradeRelationParameters(
        previousTradeId,
        positionDetails.postn_id,
        res
      );

      await updateCumulativeExtraCashGenerated(
        partialOrderDetails.order_ladder_id,
        partialOrderDetails.order_id,
        userId,
        res
      );

      const ladderData = await dd_ladders_implementation.findByPk(
        partialOrderDetails.order_ladder_id,
        { raw: true }
      );
      const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
        cashHoldingOrder(
          convertToCurrency(ladderData.lad_cash_needed),
          convertToCurrency(ladderData.lad_initial_buy_price)
        );

      const lastExecutedOrder = await dd_orders.findOne({
        attributes: ["order_id", "cumulative_executed_orders"],
        where: {
          order_ladder_id: partialOrderDetails.order_ladder_id,
          order_status: "CLOSED",
          isDeletedOrders: false,
        },
        raw: true,
        order: [["createdAt", "DESC"]],
      });

      const buyHoldingOrderObject = {
        order_type: "BUY",
        order_status: "OPEN",
        order_ladder_name: ladderData.lad_name,
        order_user_id: order.userId,
        order_position_id: partialOrderDetails.order_position_id,
        order_ladder_id: partialOrderDetails.order_ladder_id,
        order_automated: 1,
        order_open_price: actualLowerBuyOrderPrice,
        order_trading_mode: partialOrderDetails.order_trading_mode,
        order_units: unitsToBuyAtLowerPrice,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: partialOrderDetails.order_exchange,
        order_ticker_id: partialOrderDetails.order_ticker_id,
        order_stock_name: partialOrderDetails.order_stock_name,
        previous_ladder_order_id: null,
        order_follow_up: "Cash_holding_order",
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
      };

      await modifyRealCashHoldingOrder(buyHoldingOrderObject);

      const buyOrderDetails = await dd_orders.findOne({
        where: {
          order_ladder_id: partialOrderDetails.order_ladder_id,
          previous_ladder_order_id:
            partialOrderDetails.previous_ladder_order_id,
          order_type: "BUY",
          order_status: "OPEN",
          isDeletedOrders: false,
          order_follow_up: { [Op.ne]: "Cash_holding_order" },
        },
        raw: true,
      });

      if (buyOrderDetails.broker_gtt_id) {
        await cancelGTTRealOrder(buyOrderDetails);
      } else {
        await cancelRealOrder(buyOrderDetails);
      }

      const buyOrderObject = {
        order_type: "BUY",
        order_status: "OPEN",
        order_ladder_name: buyOrderDetails.order_ladder_name,
        order_user_id: userId,
        order_position_id: buyOrderDetails.order_position_id,
        order_ladder_id: buyOrderDetails.order_ladder_id,
        order_automated: 1,
        order_open_price: ladderDetails.lad_last_trade_order_price,
        order_trading_mode: buyOrderDetails.order_trading_mode,
        order_units: Math.abs(convertToUnits(brokerOrderDetails.executedUnits)),
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: buyOrderDetails.order_exchange,
        order_ticker_id: buyOrderDetails.order_ticker_id,
        order_stock_name: buyOrderDetails.order_stock_name,
        previous_ladder_order_id: buyOrderDetails.previous_ladder_order_id,
        cumulative_executed_orders:
          partialOrderDetails.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };

      const buyOrder = await createRealTradingOrder(buyOrderObject);
      await create_user_activity(
        `${buyOrder.createOrderList[0].order_stock_name} (${buyOrder.createOrderList[0].order_exchange}) Buy Order Created. ${buyOrder.createOrderList[0].order_id}`,
        buyOrder.createOrderList[0].order_user_id,
        buyOrder.createOrderList[0].order_ladder_id,
        {
          buy_entry: convertToCurrency(
            buyOrder.createOrderList[0].order_open_price
          ),
          buyQuantity: convertToUnits(buyOrder.createOrderList[0].order_units),
        },
        `Open Order`,
        1,
        null,
        res
      );
      const updatedPreviousTradeId = await findPreviousTradeId(
        ladderData.lad_id,
        userId,
        res
      );
      await createBuyOrderTradeRelation(
        buyOrder,
        ladderData,
        updatedPreviousTradeId,
        res
      );
    } else if (
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "BUY"
    ) {
      let type = `BUY Trade Execute`;
      let jsonData = {};

      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = order.id;
      jsonData.buyQuantity = order.units;

      await create_user_activity(
        `${partialOrderDetails.order_stock_name} (${partialOrderDetails.order_exchange}) Partial BUY Order Executed.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );

      const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

      await create_user_activity(
        `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
        order.price,
        ladderDetails.lad_default_buy_sell_quantity,
        ladderDetails.lad_step_size,
        order.units,
        ladderDetails.future_stock_to_buy,
      );

      await create_user_activity(
        `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
        ladderDetails,
        brokerOrderDetails.executedUnits,
        currentFutureStockToBuy
      );

      await create_user_activity(
        `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const extraCashGenerated = stm.calculateExtraCashGenerated(
        ladderDetails.lad_cash_needed,
        cashGain,
        cashNeededForCurrentOrder
      );

      await create_user_activity(
        `Extra cash generated for partial buy order ${order.id
        } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await updateOrdersTradeStatusParameters(
        partialOrderDetails.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        "BUY",
        brokerOrderDetails.executedPrice,
        res
      );
      await updateOrdersTradePerformanceParameters(
        partialOrderDetails.order_id,
        null,
        res
      );
      const orderTradeData = await updateOrdersTradeRelationParameters(
        partialOrderDetails.order_id,
        null,
        partialOrderDetails.order_ladder_id,
        null,
        res
      );

      await updateOrderStatusParameters(
        partialOrderDetails.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        partialOrderDetails.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
        res,
        false,
        cashNeededForCurrentOrder
      );

      await updateBrokerageAndTaxesInOrder(brokerOrderDetails, partialOrderDetails.order_id, partialOrderDetails);

      await updateNumberOfTradesCountOfLadder(
        partialOrderDetails.order_ladder_id
      );
      await updateOrderPerformanceParameters(
        partialOrderDetails.order_id,
        null,
        extraCashGenerated,
        res
      );

      const createdTradeDetails = await createTrade(
        partialOrderDetails.order_id,
        cashGain,
        0,
        extraCashGenerated,
        res
      );

      await create_user_activity(
        `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Trade created",
        2,
        null,
        res
      );

      const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);

      await create_user_activity(
        `Calculate cash needed for previous order : ${cashNeededForPreviousOrder}`,
        order.userId,
        partialOrderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );
      const differenceInPrevAndCurrentcashNeededOfALadder =
        cashNeededForCurrentOrder - cashNeededForPreviousOrder;
      if (createdTradeDetails.status == true) {
        await updateLadderStatusParameters(
          createdTradeDetails.data.trade_ladder_id,
          cashGain,
          createdTradeDetails.data.trade_execution_price,
          createdTradeDetails.data.trade_total_units,
          true,
          partialOrderDetails.order_open_price,
          cashNeededForCurrentOrder,
          res,
          brokerOrderDetails,
          currentFutureStockToBuy
        );

        await updateLadderRelationParameters(
          createdTradeDetails.data.trade_ladder_id,
          createdTradeDetails.data.trade_id,
          null,
          res
        );

        await updateLadderPerformanceParameters(
          partialOrderDetails.order_ladder_id,
          extraCashGenerated,
          null,
          res
        );

        await updateLadderCalculatedParameters(
          partialOrderDetails.order_ladder_id,
          cashGain,
          res
        );

        await updateOrdersTradeRelationParameters(
          partialOrderDetails.order_id,
          createdTradeDetails.data.trade_id,
          null,
          null,
          res
        );
      }

      await updateLadderRecentOrderAndPrevNextParameters(
        partialOrderDetails.order_ladder_id,
        partialOrderDetails.order_id
      );

      await createOrUpdatePosition(
        cashGain,
        brokerOrderDetails.executedUnits,
        0,
        extraCashGenerated,
        partialOrderDetails,
        cashGain,
        res,
        brokerOrderDetails
      );

      await updateAccountPerformanceParameters(
        partialOrderDetails,
        0,
        extraCashGenerated
      );
      const accountUpdateObj = {
        oldLadderCashLeft: ladderDetails.lad_cash_left,
        cashGain: cashGain,
        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
        ladderOldCashGain: ladderDetails.lad_cash_gain,
      }
      await updateAccountCalculatedValuesParameters(
        partialOrderDetails,
        cashGain,
        differenceInPrevAndCurrentcashNeededOfALadder,
        accountUpdateObj
      );

      await updateCumulativeExtraCashGenerated(
        partialOrderDetails.order_ladder_id,
        partialOrderDetails.order_id,
        userId,
        res
      );

      const ladderData = await dd_ladders_implementation.findByPk(
        partialOrderDetails.order_ladder_id,
        { raw: true }
      );
      const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
        cashHoldingOrder(
          convertToCurrency(ladderData.lad_cash_needed),
          convertToCurrency(ladderData.lad_initial_buy_price)
        );

      const lastExecutedOrder = await dd_orders.findOne({
        attributes: ["order_id", "cumulative_executed_orders"],
        where: {
          order_ladder_id: partialOrderDetails.order_ladder_id,
          order_status: "CLOSED",
          isDeletedOrders: false,
        },
        raw: true,
        order: [["createdAt", "DESC"]],
      });

      const buyHoldingOrderObject = {
        order_type: "BUY",
        order_status: "OPEN",
        order_ladder_name: ladderData.lad_name,
        order_user_id: order.userId,
        order_position_id: partialOrderDetails.order_position_id,
        order_ladder_id: partialOrderDetails.order_ladder_id,
        order_automated: 1,
        order_open_price: actualLowerBuyOrderPrice,
        order_trading_mode: partialOrderDetails.order_trading_mode,
        order_units: unitsToBuyAtLowerPrice,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: partialOrderDetails.order_exchange,
        order_ticker_id: partialOrderDetails.order_ticker_id,
        order_stock_name: partialOrderDetails.order_stock_name,
        previous_ladder_order_id: null,
        order_follow_up: "Cash_holding_order",
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
      };

      await modifyRealCashHoldingOrder(buyHoldingOrderObject);

      const sellOrderDetails = await dd_orders.findOne({
        where: {
          order_ladder_id: partialOrderDetails.order_ladder_id,
          previous_ladder_order_id:
            partialOrderDetails.previous_ladder_order_id,
          order_type: "SELL",
          order_status: "OPEN",
          isDeletedOrders: false,
          order_follow_up: { [Op.ne]: "Cash_holding_order" },
        },
        raw: true,
      });


      if (sellOrderDetails.broker_gtt_id) {
        await cancelGTTRealOrder(sellOrderDetails);
      } else {
        await cancelRealOrder(sellOrderDetails);
      }

      const sellOrderObject = {
        order_type: "SELL",
        order_status: "OPEN",
        order_ladder_name: sellOrderDetails.order_ladder_name,
        order_user_id: userId,
        order_position_id: sellOrderDetails.order_position_id,
        order_ladder_id: sellOrderDetails.order_ladder_id,
        order_automated: 1,
        order_open_price: ladderDetails.lad_last_trade_order_price,
        order_trading_mode: sellOrderDetails.order_trading_mode,
        order_units: -convertToUnits(brokerOrderDetails.executedUnits),
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: sellOrderDetails.order_exchange,
        order_ticker_id: sellOrderDetails.order_ticker_id,
        order_stock_name: sellOrderDetails.order_stock_name,
        previous_ladder_order_id: sellOrderDetails.previous_ladder_order_id,
        cumulative_executed_orders:
          partialOrderDetails.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };

      const sellOrder = await createRealTradingOrder(
        sellOrderObject,
        partialOrderDetails.order_trading_mode
      );
      await create_user_activity(
        `${sellOrder.createOrderList[0].order_stock_name} (${sellOrder.createOrderList[0].order_exchange}) Sell Order Created. ${sellOrder.createOrderList[0].order_id}`,
        sellOrder.createOrderList[0].order_user_id,
        sellOrder.createOrderList[0].order_ladder_id,
        {
          sell_entry: convertToCurrency(
            sellOrder.createOrderList[0].order_open_price
          ),
          sellQuantity: convertToUnits(
            sellOrder.createOrderList[0].order_units
          ),
        },
        `Open Order`,
        1,
        null,
        res
      );
      const previousTradeId = await findPreviousTradeId(
        ladderData.lad_id,
        userId,
        res
      );
      await createSellOrderTradeRelation(
        sellOrder,
        ladderData,
        previousTradeId,
        res
      );
    }
  } catch (error) {
    // console.log("error", error);
    throw error;
  }
};

const executePartialInitialBuyOrder = async (
  partialOrderDetails,
  ladderDetails,
  brokerOrderDetails,
  res = ""
) => {
  try {
    const stm = new Stm();

    const userId = partialOrderDetails.order_user_id;
    let type = `BUY Trade Execute`;
    let jsonData = {};

    jsonData.trade_exe_price = convertToCurrency(
      brokerOrderDetails.executedPrice
    );
    jsonData.ticketNumber = partialOrderDetails.order_id;
    jsonData.buyQuantity = partialOrderDetails.order_units;

    await create_user_activity(
      `${partialOrderDetails.order_stock_name} (${partialOrderDetails.order_exchange}) Partial Initial BUY Order Executed.`,
      userId,
      partialOrderDetails.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );

    const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

    await create_user_activity(
      `Calculate cash gain for current order ${partialOrderDetails.order_id} : ${cashGain}.`,
      userId,
      partialOrderDetails.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
      partialOrderDetails.order_open_price,
      ladderDetails.lad_default_buy_sell_quantity,
      ladderDetails.lad_step_size,
      partialOrderDetails.order_units,
      ladderDetails.future_stock_to_buy,
      true
    );

    await create_user_activity(
      `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${partialOrderDetails.order_id}`,
      userId,
      partialOrderDetails.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
      ladderDetails,
      brokerOrderDetails.executedUnits,
      currentFutureStockToBuy
    );

    await create_user_activity(
      `Calculate cash needed for current order ${partialOrderDetails.order_id} : ${cashNeededForCurrentOrder}.`,
      userId,
      partialOrderDetails.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    const extraCashGenerated = 0;

    await create_user_activity(
      `Extra cash generated for partial buy order ${partialOrderDetails.order_id
      } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
      userId,
      partialOrderDetails.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    await updateOrdersTradeStatusParameters(
      partialOrderDetails.order_id,
      "CLOSED",
      brokerOrderDetails.executedUnits,
      cashGain,
      "BUY",
      brokerOrderDetails.executedPrice,
      res
    );
    await updateOrdersTradePerformanceParameters(
      partialOrderDetails.order_id,
      null,
      res
    );
    const orderTradeData = await updateOrdersTradeRelationParameters(
      partialOrderDetails.order_id,
      null,
      partialOrderDetails.order_ladder_id,
      null,
      res
    );

    await updateOrderStatusParameters(
      partialOrderDetails.order_id,
      "CLOSED",
      brokerOrderDetails.executedUnits,
      cashGain,
      brokerOrderDetails.executedPrice,
      partialOrderDetails.order_lad_current_quantity,
      orderTradeData.trade_total_units, //total trade units
      orderTradeData.ot_order_closed_units,
      orderTradeData.ot_trade_units,
      res,
      true,
      cashNeededForCurrentOrder
    );

    await updateNumberOfTradesCountOfLadder(
      partialOrderDetails.order_ladder_id
    );

    await updateOrderPerformanceParameters(
      partialOrderDetails.order_id,
      null,
      extraCashGenerated,
      res
    );

    const createdTradeDetails = await createTrade(
      partialOrderDetails.order_id,
      cashGain,
      0,
      extraCashGenerated,
      res
    );

    await create_user_activity(
      `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
      userId,
      partialOrderDetails.order_ladder_id,
      {},
      "Trade created",
      2,
      null,
      res
    );

    const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);

    await create_user_activity(
      `Calculate cash needed for previous order : ${cashNeededForPreviousOrder}`,
      userId,
      partialOrderDetails.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    const differenceInPrevAndCurrentcashNeededOfALadder =
      cashNeededForCurrentOrder - cashNeededForPreviousOrder;
    if (createdTradeDetails.status == true) {
      await updateLadderStatusParameters(
        createdTradeDetails.data.trade_ladder_id,
        cashGain,
        createdTradeDetails.data.trade_execution_price,
        createdTradeDetails.data.trade_total_units,
        false,
        partialOrderDetails.order_open_price,
        cashNeededForCurrentOrder,
        res,
        brokerOrderDetails,
        currentFutureStockToBuy
      );

      await updateLadderRelationParameters(
        createdTradeDetails.data.trade_ladder_id,
        createdTradeDetails.data.trade_id,
        null,
        res
      );

      await updateLadderPerformanceParameters(
        partialOrderDetails.order_ladder_id,
        extraCashGenerated,
        null,
        res
      );

      await updateLadderCalculatedParameters(
        partialOrderDetails.order_ladder_id,
        cashGain,
        res
      );

      await updateOrdersTradeRelationParameters(
        partialOrderDetails.order_id,
        createdTradeDetails.data.trade_id,
        null,
        null,
        res
      );
    }

    await updateLadderRecentOrderAndPrevNextParameters(
      partialOrderDetails.order_ladder_id,
      partialOrderDetails.order_id
    );

    const checkTickerPositionExist = await dd_positions.findOne({ where: { postn_ticker_id: partialOrderDetails.order_ticker_id, postn_user_id: partialOrderDetails.order_user_id, postn_trading_mode: partialOrderDetails.order_trading_mode, postn_position_status: "OPEN", isDeletedPosition: false } })

    const positionDetails = await createOrUpdatePosition(
      cashGain,
      brokerOrderDetails.executedUnits,
      0,
      extraCashGenerated,
      partialOrderDetails,
      cashGain,
      res,
      brokerOrderDetails
    );

    if (checkTickerPositionExist) {
      await updateLadderRelationParameters(partialOrderDetails.order_ladder_id, null, positionDetails.postn_id, res);

      const total_tax_cost = await dd_ladders_implementation.sum('total_tax_cost', {
        where: {
          lad_position_id: positionDetails.postn_id,
          isDeleteLadImp: false,
        }
      });

      const actual_brokerage_cost = await dd_ladders_implementation.sum('actual_brokerage_cost', {
        where: {
          lad_position_id: positionDetails.postn_id,
          isDeleteLadImp: false,
        }
      });

      await dd_positions.update(
        { total_tax_cost: (convertToCurrency(total_tax_cost)).toFixed(2), actual_brokerage_cost: (convertToCurrency(actual_brokerage_cost)).toFixed(2) },
        { where: { postn_id: positionDetails.postn_id } }
      );

      await updateOrdersTradeRelationParameters(partialOrderDetails.order_id, null, null, positionDetails.postn_id, res);
      await updateOrderRelationParameters(partialOrderDetails.order_id, positionDetails.postn_id, res);
    }

    await updateAccountPerformanceParameters(
      partialOrderDetails,
      0,
      extraCashGenerated
    );

    await updateAccountCalculatedValuesParameters(
      partialOrderDetails,
      cashGain,
      differenceInPrevAndCurrentcashNeededOfALadder,
    );

    await updateCumulativeExtraCashGenerated(
      partialOrderDetails.order_ladder_id,
      partialOrderDetails.order_id,
      userId,
      res
    );

  } catch (error) {
    // console.log("error", error);
    throw error;
  }
};

const handleExecutionOfReplicateTradeOrder = async (
  orderObject,
  ladderDetails,
  brokerOrderDetails,
  initialBuy,
  order,
  userId,
  res
) => {
  if (brokerOrderDetails.orderType == "BUY") {
    let type = `Replicate BUY Trade Execute`;
    let jsonData = {};

    jsonData.trade_exe_price = convertToCurrency(
      brokerOrderDetails.executedPrice
    );
    jsonData.ticketNumber = order.id;
    jsonData.buyQuantity = order.units;
    await create_user_activity(
      `${orderObject.order_id} ${orderObject.order_stock_name} (${orderObject.order_exchange}) Replicate BUY Order Executed.`,
      order.userId,
      orderObject.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );

    let cashGain = 0;
    if (orderObject.order_trading_mode == "REAL") {
      cashGain = convertToCurrency(brokerOrderDetails.cashGain);
    } else {
      cashGain = await calculateCashGain(
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );
    }

    await create_user_activity(
      `Calculate cash gain for replicate order ${order.id} : ${cashGain}.`,
      order.userId,
      orderObject.order_ladder_id,
      orderObject.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    const extraCashGenerated = 0;

    await updateOrdersTradeStatusParameters(
      orderObject.order_id,
      "CLOSED",
      brokerOrderDetails.executedUnits,
      cashGain,
      "BUY",
      brokerOrderDetails.executedPrice,
      res
    );

    await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
    await updateOrdersTradePerformanceParameters(
      orderObject.order_id,
      null,
      res
    );
    const orderTradeData = await updateOrdersTradeRelationParameters(
      orderObject.order_id,
      null,
      orderObject.order_ladder_id,
      null,
      res
    );

    await updateOrderStatusParameters(
      orderObject.order_id,
      "CLOSED",
      brokerOrderDetails.executedUnits,
      cashGain,
      brokerOrderDetails.executedPrice,
      orderObject.order_lad_current_quantity,
      orderTradeData.trade_total_units,
      orderTradeData.ot_order_closed_units,
      orderTradeData.ot_trade_units,
      res
    );
    await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
    await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
    await updateOrderPerformanceParameters(
      orderObject.order_id,
      null,
      extraCashGenerated,
      res
    );

    const createdTradeDetails = await createTradeforReplicate(
      orderObject.order_id,
      cashGain,
      0,
      extraCashGenerated,
      res
    );

    await create_user_activity(
      `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
      order.userId,
      orderObject.order_ladder_id,
      {},
      "Trade created",
      2,
      null,
      res
    );

    if (createdTradeDetails.status == true) {
      await updateOrdersTradeRelationParameters(
        orderObject.order_id,
        createdTradeDetails.data.trade_id,
        null,
        null,
        res
      );
    }

    const positionDetails = await createOrUpdatePosition(
      cashGain,
      brokerOrderDetails.executedUnits,
      0,
      extraCashGenerated,
      orderObject,
      cashGain,
      res,
      brokerOrderDetails
    );

    await updateAccountPerformanceParameters(
      orderObject,
      0,
      extraCashGenerated
    );

    const estimatedCashForReplicateTrade =
      convertToUnits(orderObject.order_units) *
      convertToCurrency(orderObject.order_open_price);
    const actualCashForReplicateTrade =
      convertToUnits(brokerOrderDetails.executedUnits) *
      convertToCurrency(brokerOrderDetails.executedPrice);
    const cashRequiredForReplicate =
      estimatedCashForReplicateTrade - actualCashForReplicateTrade;

    await create_user_activity(
      `Adding cash in account unallocated cash : ${cashRequiredForReplicate}.`,
      order.userId,
      orderObject.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    await dd_user_account_details.update(
      {
        account_unallocated_cash: Sequelize.literal(
          `account_unallocated_cash + ${cashRequiredForReplicate}`
        ),
        account_cash_for_new_ladders: Sequelize.literal(
          `account_cash_for_new_ladders + ${cashRequiredForReplicate}`
        ),
      },
      {
        where: {
          account_user_id: order.userId,
          account_trading_mode: orderObject.order_trading_mode,
          isAccountDetailsDeleted: false,
        },
      }
    );

    await create_user_activity(
      `Adding cash in position: ${orderObject.order_position_id} cash allocated : ${cashRequiredForReplicate}.`,
      order.userId,
      orderObject.order_ladder_id,
      {},
      "Fetch Details",
      2,
      null,
      res
    );

    await dd_positions.update(
      {
        postn_cash_allocated: Sequelize.literal(
          `postn_cash_allocated + ${actualCashForReplicateTrade}`
        ),
      },
      { where: { postn_id: ladderDetails.lad_position_id } }
    );

    await updateAccountCalculatedValuesParameters(orderObject, cashGain, null);

    if (createdTradeDetails.status == true) {
      await updateTradeRelationParameters(
        createdTradeDetails.data.trade_id,
        positionDetails.postn_id,
        res
      );
      let type = `Trade Replication`;
      let jsonData = {};

      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = order.id;
      jsonData.buyQuantity = order.units;
      await create_user_activity(
        `${orderObject.order_stock_name} (${orderObject.order_exchange}) Trade Replicated.`,
        order.userId,
        null,
        jsonData,
        type,
        1,
        null,
        res
      );

      const sellOrderObject = {
        order_type: "SELL",
        order_status: "OPEN",
        order_ladder_name: orderObject.order_ladder_name,
        order_user_id: userId,
        order_position_id: orderObject.order_position_id,
        order_ladder_id: orderObject.order_ladder_id,
        order_automated: 1,
        order_open_price: orderObject.follow_up_price,
        order_trading_mode: orderObject.order_trading_mode,
        order_units: -orderObject.order_units,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: orderObject.order_exchange,
        order_ticker_id: orderObject.order_ticker_id,
        order_stock_name: orderObject.order_stock_name,
        order_follow_up: orderObject.order_follow_up,
        manual_order_trade_id: createdTradeDetails.data.trade_id,
        previous_ladder_order_id: orderObject.order_id,
        cumulative_executed_orders:
          orderObject.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };

      let sellOrderDetails = null;
      if (orderObject.order_trading_mode == "REAL") {
        sellOrderDetails = await createRealTradingOrder(sellOrderObject);
      } else {
        sellOrderDetails = await createOrder(
          sellOrderObject,
          sellOrderObject.order_trading_mode
        );
      }
      const ladderDetails = await dd_ladders_implementation.findByPk(
        orderObject.order_ladder_id,
        { raw: true }
      );
      await createSellOrderTradeRelation(
        sellOrderDetails,
        ladderDetails,
        createdTradeDetails.data.trade_id,
        res
      );

      type = `Open Order`;
      jsonData = {};
      jsonData.sell_entry = convertToCurrency(
        sellOrderDetails.createOrderList[0].order_open_price
      );
      jsonData.sellQuantity = convertToUnits(orderObject.order_units);
      await create_user_activity(
        `${sellOrderObject.order_stock_name} (${sellOrderObject.order_exchange}) Replicate Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
        sellOrderObject.order_user_id,
        sellOrderObject.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );
    }
  } else if (brokerOrderDetails.orderType == "SELL") {
    let type = `SELL Trade Execute`;
    let jsonData = {};

    const trade = await dd_trades.findOne({
      where: {
        trade_id: orderObject.manual_order_trade_id,
        trade_status: "UNSETTLED",
      },
      order: [["createdAt", "DESC"]],
      raw: true,
    });

    const purchasePrice = trade.trade_execution_price;

    jsonData.trade_exe_price = convertToCurrency(
      brokerOrderDetails.executedPrice
    );
    jsonData.ticketNumber = order.id;
    jsonData.buyQuantity = order.units;
    jsonData.profit = convertToCurrency(
      (
        -order.units *
        (convertToCurrency(brokerOrderDetails.executedPrice) -
          convertToCurrency(purchasePrice))
      ).toFixed(2)
    );
    await create_user_activity(
      `${orderObject.order_id} ${orderObject.order_stock_name} (${orderObject.order_exchange}) Sell Order Executed.`,
      order.userId,
      orderObject.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );

    let cashGain = 0;
    if (orderObject.order_trading_mode == "REAL") {
      cashGain = convertToCurrency(brokerOrderDetails.cashGain);
    } else {
      cashGain = await calculateCashGain(
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );
    }

    await updateOrderStatusParameters(
      orderObject.order_id,
      "CLOSED",
      brokerOrderDetails.executedUnits,
      cashGain,
      brokerOrderDetails.executedPrice,
      res
    );

    await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
    await create_user_activity(
      `Calculate cash gain for replicate order ${order.id} : ${cashGain}.`,
      order.userId,
      orderObject.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    const extraCashGenerated = 0;

    await create_user_activity(
      `Extra cash generated for replicate order ${order.id
      } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
      order.userId,
      orderObject.order_ladder_id,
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
        orderObject.order_ladder_id,
        extraCashGenerated,
        res,
        orderObject.manual_order_trade_id
      );

    await create_user_activity(
      `Calculated totalRealizedProfit & totalUnsoldStockCashGain: ${totalRealizedProfit} & ${totalUnsoldStockCashGain}.`,
      order.userId,
      orderObject.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    await updateOrderTradesParameters(
      orderObject.order_id,
      brokerOrderDetails.executedUnits,
      brokerOrderDetails.executedPrice
    );

    await updateOrdersTradePerformanceParameters(
      orderObject.order_id,
      totalRealizedProfit,
      res
    );
    const orderTradeData = await updateOrdersTradeRelationParameters(
      orderObject.order_id,
      null,
      orderObject.order_ladder_id,
      null,
      res
    );

    await updateOrderStatusParameters(
      orderObject.order_id,
      "CLOSED",
      brokerOrderDetails.executedUnits,
      cashGain,
      brokerOrderDetails.executedPrice,
      orderObject.order_lad_current_quantity,
      orderTradeData.trade_total_units,
      orderTradeData.ot_order_closed_units,
      orderTradeData.ot_trade_units,
      res
    );
    await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
    await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
    await updateOrderPerformanceParameters(
      orderObject.order_id,
      totalRealizedProfit,
      extraCashGenerated,
      res
    );

    const previousTradeId = orderObject.manual_order_trade_id;

    await updateOrdersTradeRelationParameters(
      orderObject.order_id,
      previousTradeId,
      null,
      null,
      res
    );

    const positionDetails = await createOrUpdatePosition(
      cashGain,
      brokerOrderDetails.executedUnits,
      totalRealizedProfit,
      extraCashGenerated,
      orderObject,
      totalUnsoldStockCashGain,
      res,
      brokerOrderDetails
    );

    const actualCashForReplicateTrade = Math.abs(
      convertToUnits(brokerOrderDetails.executedUnits) *
      convertToCurrency(brokerOrderDetails.executedPrice)
    );
    console.log("actualCashForReplicateTrade__", actualCashForReplicateTrade);

    await create_user_activity(
      `Adding cash in account unallocated cash : ${actualCashForReplicateTrade}.`,
      order.userId,
      orderObject.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    await dd_user_account_details.update(
      {
        account_unallocated_cash: Sequelize.literal(
          `account_unallocated_cash + ${actualCashForReplicateTrade}`
        ),
        account_cash_for_new_ladders: Sequelize.literal(
          `account_cash_for_new_ladders + ${actualCashForReplicateTrade}`
        ),
      },
      {
        where: {
          account_user_id: order.userId,
          account_trading_mode: orderObject.order_trading_mode,
          isAccountDetailsDeleted: false,
        },
      }
    );

    await create_user_activity(
      `Removing cash from position: ${orderObject.order_position_id} cash allocated : ${actualCashForReplicateTrade}.`,
      order.userId,
      orderObject.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    await dd_positions.update(
      {
        postn_cash_allocated: Sequelize.literal(
          `postn_cash_allocated - ${actualCashForReplicateTrade}`
        ),
      },
      { where: { postn_id: ladderDetails.lad_position_id } }
    );

    await updateAccountPerformanceParameters(
      orderObject,
      totalRealizedProfit,
      extraCashGenerated
    );

    await updateAccountCalculatedValuesParameters(
      orderObject,
      totalUnsoldStockCashGain,
      null
    );
  }
};

const handleExecutionOfReduceTradeOrder = async (
  orderObject,
  ladderDetails,
  brokerOrderDetails,
  initialBuy,
  order,
  userId,
  res
) => {
  const stm = new Stm();
  let type = `SELL Trade Execute`;
  let jsonData = {};

  const trade = await dd_trades.findOne({
    where: {
      trade_ladder_id: orderObject.order_ladder_id,
      trade_status: "UNSETTLED",
    },
    order: [["createdAt", "DESC"]],
    raw: true,
  });

  const purchasePrice = trade.trade_execution_price;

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
    `${orderObject.order_id} ${orderObject.order_stock_name} (${orderObject.order_exchange}) Reduce Sell Order Executed.`,
    order.userId,
    orderObject.order_ladder_id,
    jsonData,
    type,
    1,
    null,
    res
  );
  type = `buyOrderClosed`;

  let cashGain = 0;
  if (orderObject.order_trading_mode == "REAL") {
    cashGain = convertToCurrency(brokerOrderDetails.cashGain);
  } else {
    cashGain = await calculateCashGain(
      brokerOrderDetails.executedUnits,
      brokerOrderDetails.executedPrice
    );
  }

  await create_user_activity(
    `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
    order.userId,
    orderObject.order_ladder_id,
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
    orderObject.order_ladder_id,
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
      orderObject.order_ladder_id,
      extraCashGenerated,
      res
    );

  await create_user_activity(
    `Calculate totalRealizedProfit & totalUnsoldStockCashGain ${totalRealizedProfit} & ${totalUnsoldStockCashGain}.`,
    order.userId,
    orderObject.order_ladder_id,
    {},
    "Calculate Details",
    2,
    null,
    res
  );

  await updateOrderTradesParameters(
    orderObject.order_id,
    brokerOrderDetails.executedUnits,
    brokerOrderDetails.executedPrice
  );

  await updateOrdersTradePerformanceParameters(
    orderObject.order_id,
    totalRealizedProfit,
    res
  );
  const orderTradeData = await updateOrdersTradeRelationParameters(
    orderObject.order_id,
    null,
    orderObject.order_ladder_id,
    null,
    res
  );

  await updateOrderStatusParameters(
    orderObject.order_id,
    "CLOSED",
    brokerOrderDetails.executedUnits,
    cashGain,
    brokerOrderDetails.executedPrice,
    orderObject.order_lad_current_quantity,
    orderTradeData.trade_total_units, //unsettedUnits
    orderTradeData.ot_order_closed_units,
    orderTradeData.ot_trade_units,
    res,
    false,
  );

  await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
  await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
  await updateOrderPerformanceParameters(
    orderObject.order_id,
    totalRealizedProfit,
    extraCashGenerated,
    res
  );

  const previousTradeId = await findPreviousTradeId(
    orderObject.order_ladder_id,
    orderObject.order_user_id,
    res
  );

  await create_user_activity(
    `Fetching previousTradeId: ${previousTradeId}.`,
    order.userId,
    orderObject.order_ladder_id,
    {},
    "Fetch & Update",
    3,
    null,
    res
  );

  if (orderObject.order_follow_up == "reduce_trade_no_follow_up") {
    const tradeId = orderObject.manual_order_trade_id;
    await updateTradeforReduce(
      order.units,
      orderObject.order_open_price,
      tradeId,
      orderObject.order_user_id
    );

    let type = `Reduce Trade`;
    let jsonData = {};

    jsonData.trade_exe_price = convertToCurrency(
      brokerOrderDetails.executedPrice
    );
    // jsonData.ticketNumber = order.id;
    // jsonData.buyQuantity = order.units;

    await create_user_activity(
      `${orderObject.order_stock_name} (${orderObject.order_exchange}) Reduce Trade successful.`,
      order.userId,
      orderObject.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );
    type = `buyOrderClosed`;

    const cashGain = await calculateCashGain(
      brokerOrderDetails.executedUnits,
      brokerOrderDetails.executedPrice
    );

    await create_user_activity(
      `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
      order.userId,
      orderObject.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );


    const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
      order.price,
      ladderDetails.lad_default_buy_sell_quantity,
      ladderDetails.lad_step_size,
      order.units,
      ladderDetails.future_stock_to_buy,
    );

    await create_user_activity(
      `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
      order.userId,
      orderObject.order_ladder_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );

    const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
      ladderDetails,
      brokerOrderDetails.executedUnits,
      currentFutureStockToBuy
    );

    await create_user_activity(
      `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
      order.userId,
      orderObject.order_ladder_id,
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
      orderObject.order_ladder_id,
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
        orderObject.order_ladder_id,
        extraCashGenerated,
        res
      );

    await updateOrderTradesParameters(
      orderObject.order_id,
      brokerOrderDetails.executedUnits,
      brokerOrderDetails.executedPrice
    );

    await updateOrdersTradePerformanceParameters(
      orderObject.order_id,
      totalRealizedProfit,
      res
    );
    const orderTradeData = await updateOrdersTradeRelationParameters(
      orderObject.order_id,
      null,
      orderObject.order_ladder_id,
      null,
      res
    );

    await updateOrderStatusParameters(
      orderObject.order_id,
      "CLOSED",
      brokerOrderDetails.executedUnits,
      cashGain,
      brokerOrderDetails.executedPrice,
      orderObject.order_lad_current_quantity,
      orderTradeData.trade_total_units, //unsettedUnits
      orderTradeData.ot_order_closed_units,
      orderTradeData.ot_trade_units,
      res,
      false,
      cashNeededForCurrentOrder
    );
    await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
    await updateOrderPerformanceParameters(
      orderObject.order_id,
      totalRealizedProfit,
      extraCashGenerated,
      res
    );

    const previousTradeId = await findPreviousTradeId(
      orderObject.order_ladder_id,
      orderObject.order_user_id,
      res
    );

    await create_user_activity(
      `${orderObject.order_stock_name} (${orderObject.order_exchange}) Reduce Trade successful.`,
      order.userId,
      orderObject.order_ladder_id,
      { trade_exe_price: convertToCurrency(brokerOrderDetails.executedPrice) },
      `Reduce Trade`,
      1,
      null,
      res
    );

    const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
    const differenceInPrevAndCurrentcashNeededOfALadder =
      cashNeededForCurrentOrder - cashNeededForPreviousOrder;

    await updateLadderStatusParameters(
      orderObject.order_ladder_id,
      cashGain,
      brokerOrderDetails.executedPrice,
      orderObject.order_units,
      true,
      orderObject.order_open_price,
      cashNeededForCurrentOrder,
      res,
      brokerOrderDetails,
      currentFutureStockToBuy
    );

    await updateLadderRelationParameters(
      orderObject.order_ladder_id,
      previousTradeId,
      null,
      res
    );

    await updateLadderPerformanceParameters(
      orderObject.order_ladder_id,
      extraCashGenerated,
      totalRealizedProfit,
      res
    );

    await updateLadderCalculatedParameters(
      orderObject.order_ladder_id,
      totalUnsoldStockCashGain,
      res
    );

    await updateOrdersTradeRelationParameters(
      orderObject.order_id,
      previousTradeId,
      null,
      null,
      res
    );

    await updateLadderRecentOrderAndPrevNextParameters(
      orderObject.order_ladder_id,
      orderObject.order_id
    );

    const positionDetails = await createOrUpdatePosition(
      cashGain,
      brokerOrderDetails.executedUnits,
      totalRealizedProfit,
      extraCashGenerated,
      orderObject,
      totalUnsoldStockCashGain,
      res,
      brokerOrderDetails
    );

    await updateAccountPerformanceParameters(
      orderObject,
      totalRealizedProfit,
      extraCashGenerated
    );

    const accountUpdateObj = {
      oldLadderCashLeft: ladderDetails.lad_cash_left,
      cashGain: cashGain,
      ladderAllocatedCash: ladderDetails.lad_cash_allocated,
      ladderOldCashGain: ladderDetails.lad_cash_gain,
    }

    await updateAccountCalculatedValuesParameters(
      orderObject,
      totalUnsoldStockCashGain,
      differenceInPrevAndCurrentcashNeededOfALadder,
      accountUpdateObj
    );

    await updateTradeRelationParameters(
      previousTradeId,
      positionDetails.postn_id,
      res
    );

    await updateCumulativeExtraCashGenerated(
      orderObject.order_ladder_id,
      orderObject.order_id,
      userId,
      res
    );
  }

};
const handleExecutionOfModifyTargetOrder = async (
  orderObject,
  ladderDetails,
  brokerOrderDetails,
  order,
  res
) => {
  try {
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
      const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
        raw: true,
      });

      const oldLadderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true })
      const modifyTargetKey = `modifyTarget-${oldLadderDetails.lad_id}`;

      const value = await getModifyTargetValue(modifyTargetKey);
      await deleteModifyTargetValue(modifyTargetKey);
      const stm = new Stm();
      const calculatedModifiedTargetValues = stm.calculateModifyTargetLadderValues(convertToCurrency(value.modifyTargetPrice), orderObject.order_open_price, oldLadderDetails)
      ladderDetails = await updateLadderDetailsForModifyTarget(calculatedModifiedTargetValues, oldLadderDetails);

      await create_user_activity(
        `${orderDetails.order_stock_name} BUY Order Executed.`,
        order.userId,
        orderObject.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );
      let cashGain = 0;
      if (orderObject.order_trading_mode == "REAL") {
        cashGain = convertToCurrency(brokerOrderDetails.cashGain);
      } else {
        cashGain = await calculateCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );
      }

      await create_user_activity(
        `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
        order.price,
        ladderDetails.lad_default_buy_sell_quantity,
        ladderDetails.lad_step_size,
        order.units,
        ladderDetails.future_stock_to_buy,
        true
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

      const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
        ladderDetails,
        brokerOrderDetails.executedUnits,
        currentFutureStockToBuy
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
        `Extra cash generated for fomo buy order ${order.id
        } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await updateOrdersTradeStatusParameters(
        orderObject.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        "BUY",
        brokerOrderDetails.executedPrice,
        res
      );
      await updateOrdersTradePerformanceParameters(
        orderObject.order_id,
        null,
        res
      );
      const orderTradeData = await updateOrdersTradeRelationParameters(
        orderObject.order_id,
        null,
        orderObject.order_ladder_id,
        null,
        res
      );

      await updateOrderStatusParameters(
        orderObject.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderObject.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
        res,
        false,
        cashNeededForCurrentOrder
      );
      await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
      await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
      await updateOrderPerformanceParameters(
        orderObject.order_id,
        null,
        extraCashGenerated,
        res
      );

      const createdTradeDetails = await createTrade(
        orderObject.order_id,
        cashGain,
        0,
        extraCashGenerated,
        res
      );

      await create_user_activity(
        `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Trade created",
        2,
        null,
        res
      );

      const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
      const differenceInPrevAndCurrentcashNeededOfALadder =
        cashNeededForCurrentOrder - cashNeededForPreviousOrder;
      if (createdTradeDetails.status == true) {
        await updateLadderStatusParameters(
          createdTradeDetails.data.trade_ladder_id,
          cashGain,
          createdTradeDetails.data.trade_execution_price,
          createdTradeDetails.data.trade_total_units,
          true,
          orderObject.order_open_price,
          cashNeededForCurrentOrder,
          res,
          brokerOrderDetails,
          currentFutureStockToBuy
        );

        await updateLadderRelationParameters(
          createdTradeDetails.data.trade_ladder_id,
          createdTradeDetails.data.trade_id,
          null,
          res
        );

        await updateLadderPerformanceParameters(
          orderObject.order_ladder_id,
          extraCashGenerated,
          null,
          res
        );

        await updateLadderCalculatedParameters(
          orderObject.order_ladder_id,
          cashGain,
          res
        );

        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          createdTradeDetails.data.trade_id,
          null,
          null,
          res
        );
      }

      await updateLadderRecentOrderAndPrevNextParameters(
        orderObject.order_ladder_id,
        orderObject.order_id
      );

      const positionDetails = await createOrUpdatePosition(
        cashGain,
        brokerOrderDetails.executedUnits,
        0,
        extraCashGenerated,
        orderObject,
        cashGain,
        res,
        brokerOrderDetails
      );

      await updateAccountPerformanceParameters(
        orderObject,
        0,
        extraCashGenerated
      );
      const accountUpdateObj = {
        oldLadderCashLeft: ladderDetails.lad_cash_left,
        cashGain: cashGain,
        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
        ladderOldCashGain: ladderDetails.lad_cash_gain,
      }
      await updateAccountCalculatedValuesParameters(
        orderObject,
        cashGain,
        differenceInPrevAndCurrentcashNeededOfALadder,
        accountUpdateObj
      );
      if (createdTradeDetails.status == true) {
        await updateTradeRelationParameters(
          createdTradeDetails.data.trade_id,
          positionDetails.postn_id,
          res
        );
      }

      const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderStepSize = await fetchLadderStepSize(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderQuantity = await fetchLadderQuantity(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const result = stm.checkWithPrice(
        convertToCurrency(brokerOrderDetails.executedPrice),
        ladderQuantity,
        null,
        convertToCurrency(orderObject.order_open_price),
        null,
        convertToUnits(orderObject.order_units),
        convertToCurrency(ladderStepSize),
        convertToUnits(ladderDefaultBuySellQty)
      );

      const limitOrderBuyPrice = result[2];
      const limitOrderBuyQty = result[3];
      const limitOrderSellPrice = result[0];
      const limitOrderSellQty = result[1];

      await create_user_activity(
        `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const orderValidationDetails = await handleLimitOrdersValidations(
        orderObject.order_id,
        orderObject.order_user_id,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        res
      );

      await handleLimitOrders(
        orderObject.order_id,
        orderObject.order_user_id,
        createdTradeDetails.data.trade_id,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        orderValidationDetails.tradesToSettle,
        res
      );
    } else if (
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "SELL"
    ) {
      let type = `SELL Trade Execute`;
      let jsonData = {};

      const trade = await dd_trades.findOne({
        where: {
          trade_ladder_id: orderObject.order_ladder_id,
          trade_status: "UNSETTLED",
        },
        order: [["createdAt", "DESC"]],
        raw: true,
      });

      const purchasePrice = trade.trade_execution_price;

      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = order.tickerId;
      jsonData.sellQuantity = order.units;
      jsonData.profit = (
        -order.units *
        (convertToCurrency(brokerOrderDetails.executedPrice) -
          convertToCurrency(purchasePrice))
      ).toFixed(2);
      const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
        raw: true,
      });

      const oldLadderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true })
      const modifyTargetKey = `modifyTarget-${oldLadderDetails.lad_id}`;
      const value = await getModifyTargetValue(modifyTargetKey);
      await deleteModifyTargetValue(modifyTargetKey);
      const stm = new Stm();
      const calculatedModifiedTargetValues = stm.calculateModifyTargetLadderValues(convertToCurrency(value.modifyTargetPrice), orderObject.order_open_price, oldLadderDetails);
      ladderDetails = await updateLadderDetailsForModifyTarget(calculatedModifiedTargetValues, oldLadderDetails);

      await create_user_activity(
        `${orderDetails.order_stock_name} Sell Order Executed.`,
        order.userId,
        orderObject.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );

      let cashGain = 0;
      if (orderObject.order_trading_mode == "REAL") {
        cashGain = convertToCurrency(brokerOrderDetails.cashGain);
      } else {
        cashGain = await calculateCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );
      }

      await create_user_activity(
        `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
        order.price,
        ladderDetails.lad_default_buy_sell_quantity,
        ladderDetails.lad_step_size,
        order.units,
        ladderDetails.future_stock_to_buy,
        true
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

      const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
        ladderDetails,
        brokerOrderDetails.executedUnits,
        currentFutureStockToBuy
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
        `Extra cash generated for fomo sell order ${order.id} : ${extraCashGenerated}.`,
        order.userId,
        orderObject.order_ladder_id,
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
          orderObject.order_ladder_id,
          extraCashGenerated,
          res
        );

      await updateOrderTradesParameters(
        orderObject.order_id,
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );

      await updateOrdersTradePerformanceParameters(
        orderObject.order_id,
        totalRealizedProfit,
        res
      );
      const orderTradeData = await updateOrdersTradeRelationParameters(
        orderObject.order_id,
        null,
        orderObject.order_ladder_id,
        null,
        res
      );

      await updateOrderStatusParameters(
        orderObject.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderObject.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
        res,
        false,
        cashNeededForCurrentOrder
      );
      await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
      await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
      await updateOrderPerformanceParameters(
        orderObject.order_id,
        totalRealizedProfit,
        extraCashGenerated,
        res
      );

      const previousTradeId = await findPreviousTradeId(
        orderObject.order_ladder_id,
        orderObject.order_user_id,
        res
      );


      const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
      const differenceInPrevAndCurrentcashNeededOfALadder =
        cashNeededForCurrentOrder - cashNeededForPreviousOrder;

      await updateLadderStatusParameters(
        orderObject.order_ladder_id,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderObject.order_units,
        true,
        orderObject.order_open_price,
        cashNeededForCurrentOrder,
        res,
        brokerOrderDetails,
        currentFutureStockToBuy
      );

      await updateLadderRelationParameters(
        orderObject.order_ladder_id,
        previousTradeId,
        null,
        res
      );

      await updateLadderPerformanceParameters(
        orderObject.order_ladder_id,
        extraCashGenerated,
        totalRealizedProfit,
        res
      );

      await updateLadderCalculatedParameters(
        orderObject.order_ladder_id,
        totalUnsoldStockCashGain,
        res
      );

      await updateOrdersTradeRelationParameters(
        orderObject.order_id,
        previousTradeId,
        null,
        null,
        res
      );

      await updateLadderRecentOrderAndPrevNextParameters(
        orderObject.order_ladder_id,
        orderObject.order_id
      );

      const positionDetails = await createOrUpdatePosition(
        cashGain,
        brokerOrderDetails.executedUnits,
        totalRealizedProfit,
        extraCashGenerated,
        orderObject,
        totalUnsoldStockCashGain,
        res,
        brokerOrderDetails
      );

      await updateAccountPerformanceParameters(
        orderObject,
        totalRealizedProfit,
        extraCashGenerated
      );
      const accountUpdateObj = {
        oldLadderCashLeft: ladderDetails.lad_cash_left,
        cashGain: cashGain,
        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
        ladderOldCashGain: ladderDetails.lad_cash_gain,
      }
      await updateAccountCalculatedValuesParameters(
        orderObject,
        totalUnsoldStockCashGain,
        differenceInPrevAndCurrentcashNeededOfALadder,
        accountUpdateObj
      );

      await updateTradeRelationParameters(
        previousTradeId,
        positionDetails.postn_id,
        res
      );

      const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderStepSize = await fetchLadderStepSize(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching step size of ladder ${orderObject.order_ladder_id} : ${ladderStepSize}`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderQuantity = await fetchLadderQuantity(
        orderObject.order_ladder_id
      );

      const result = stm.checkWithPrice(
        convertToCurrency(brokerOrderDetails.executedPrice),
        ladderQuantity,
        convertToCurrency(orderObject.order_open_price),
        null,
        Math.abs(convertToUnits(orderObject.order_units)),
        null,
        convertToCurrency(ladderStepSize),
        convertToUnits(ladderDefaultBuySellQty)
      );

      const limitOrderBuyPrice = result[2];
      const limitOrderBuyQty = result[3];
      const limitOrderSellPrice = result[0];
      const limitOrderSellQty = result[1];

      await create_user_activity(
        `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const orderValidationDetails = await handleLimitOrdersValidations(
        orderObject.order_id,
        orderObject.order_user_id,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        res
      );

      await handleLimitOrders(
        orderObject.order_id,
        orderObject.order_user_id,
        previousTradeId,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        orderValidationDetails.tradesToSettle,
        res
      );
    }
  } catch (error) {
    throw error;
  }
};

const executeOrderForFomoBuySellOrder = async (
  orderObject,
  ladId,
  res,
  userId,
  tradingMode,
  isInitialBuy
) => {
  try {
    let rejectedOrders = [];
    console.log("In _orderObject executeOrderForFomoBuySellOrder", orderObject);
    const order = {
      id: orderObject.order_id,
      units: orderObject.order_units,
      price: orderObject.order_open_price,
      productType: "LIMIT",
      orderType: orderObject.order_type,
      tickerId: orderObject.order_ticker_id,
      userId: orderObject.order_user_id,
      tradingMode: tradingMode,
    };

    const brokerOrderDetails = await simulatedBroker(order);
    if (
      isInitialBuy == false &&
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "BUY" &&
      orderObject.order_follow_up == "ADD_CASH"
    ) {
      const oldLadderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true });
      const addCashKey = `addCash-${orderObject.order_ladder_id}`;
      const value = await getAddCashValue(addCashKey);
      await deleteAddCashValue(addCashKey);
      const stm = new Stm();
      const calculatedAddCashValues = stm.calculateAddCashToLadderValues(convertToCurrency(value.cashAdded), orderObject.order_open_price, oldLadderDetails, convertToCurrency(brokerOrderDetails.executedPrice));
      const actualCashAdded = convertToCurrency(value.cashAdded) - convertToCurrency(calculatedAddCashValues.cashToBeReturned);

      calculatedAddCashValues.newCashAllocated = actualCashAdded + convertToCurrency(oldLadderDetails.lad_cash_allocated)
      calculatedAddCashValues.k = convertToCurrency(calculatedAddCashValues.newTargetPrice) / convertToCurrency(calculatedAddCashValues.newInitialBuyPrice);
      calculatedAddCashValues.na = convertToCurrency(calculatedAddCashValues.newNumberOfStepsAbove);
      calculatedAddCashValues.nb = convertToCurrency(calculatedAddCashValues.newNumberOfStepsBelow);

      const ladderDetails = await updateLadderDetailsForAddCashOrWithdrawCash(calculatedAddCashValues, oldLadderDetails);

      await create_user_activity(
        `Calculate cash added for ladder: actualCashAdded: ${actualCashAdded} & cash assigned: ${value.cashAdded}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await dd_user_account_details.decrement(
        {
          account_unallocated_cash: actualCashAdded,
          account_cash_for_new_ladders: actualCashAdded,
        },
        {
          where: {
            account_user_id: orderObject.order_user_id,
            isAccountDetailsDeleted: false,
            account_trading_mode: ladderDetails.lad_trading_mode,
          },
        }
      );

      let type = `BUY Trade Execute`;
      let jsonData = {};
      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = order.tickerId;
      jsonData.buyQuantity = order.units;
      const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
        raw: true,
      });

      await create_user_activity(
        `${orderDetails.order_stock_name} BUY Order Executed.`,
        order.userId,
        orderObject.order_ladder_id,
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
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
        order.price,
        ladderDetails.lad_default_buy_sell_quantity,
        ladderDetails.lad_step_size,
        order.units,
        ladderDetails.future_stock_to_buy,
        true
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

      const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
        ladderDetails,
        brokerOrderDetails.executedUnits,
        currentFutureStockToBuy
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
        `Extra cash generated for fomo buy order ${order.id
        } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await updateOrdersTradeStatusParameters(
        orderObject.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        "BUY",
        brokerOrderDetails.executedPrice,
        res
      );
      await updateOrdersTradePerformanceParameters(
        orderObject.order_id,
        null,
        res
      );
      const orderTradeData = await updateOrdersTradeRelationParameters(
        orderObject.order_id,
        null,
        orderObject.order_ladder_id,
        null,
        res
      );

      await updateOrderStatusParameters(
        orderObject.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderObject.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
        res,
        false,
        cashNeededForCurrentOrder
      );
      await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
      await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
      await updateOrderPerformanceParameters(
        orderObject.order_id,
        null,
        extraCashGenerated,
        res
      );

      const createdTradeDetails = await createTrade(
        orderObject.order_id,
        cashGain,
        0,
        extraCashGenerated,
        res
      );

      await create_user_activity(
        `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Trade created",
        2,
        null,
        res
      );

      const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
      const differenceInPrevAndCurrentcashNeededOfALadder =
        cashNeededForCurrentOrder - cashNeededForPreviousOrder;
      if (createdTradeDetails.status == true) {
        await updateLadderStatusParameters(
          createdTradeDetails.data.trade_ladder_id,
          cashGain,
          createdTradeDetails.data.trade_execution_price,
          createdTradeDetails.data.trade_total_units,
          true,
          orderObject.order_open_price,
          cashNeededForCurrentOrder,
          res,
          brokerOrderDetails,
          currentFutureStockToBuy
        );

        await updateLadderRelationParameters(
          createdTradeDetails.data.trade_ladder_id,
          createdTradeDetails.data.trade_id,
          null,
          res
        );

        await updateLadderPerformanceParameters(
          orderObject.order_ladder_id,
          extraCashGenerated,
          null,
          res
        );

        await updateLadderCalculatedParameters(
          orderObject.order_ladder_id,
          cashGain,
          res
        );

        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          createdTradeDetails.data.trade_id,
          null,
          null,
          res
        );
      }

      await updateLadderRecentOrderAndPrevNextParameters(
        orderObject.order_ladder_id,
        orderObject.order_id
      );

      const positionDetails = await createOrUpdatePosition(
        cashGain,
        brokerOrderDetails.executedUnits,
        0,
        extraCashGenerated,
        orderObject,
        cashGain,
        res,
        brokerOrderDetails
      );

      await updateAccountPerformanceParameters(
        orderObject,
        0,
        extraCashGenerated
      );
      const accountUpdateObj = {
        oldLadderCashLeft: ladderDetails.lad_cash_left,
        cashGain: cashGain,
        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
        ladderOldCashGain: ladderDetails.lad_cash_gain,
      }

      await updateAccountCalculatedValuesParameters(
        orderObject,
        cashGain,
        differenceInPrevAndCurrentcashNeededOfALadder,
        accountUpdateObj
      );
      if (createdTradeDetails.status == true) {
        await updateTradeRelationParameters(
          createdTradeDetails.data.trade_id,
          positionDetails.postn_id,
          res
        );
      }

      await updateCumulativeExtraCashGenerated(
        orderObject.order_ladder_id,
        orderObject.order_id,
        userId,
        res
      );

      const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderStepSize = await fetchLadderStepSize(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderQuantity = await fetchLadderQuantity(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const result = stm.checkWithPrice(
        convertToCurrency(brokerOrderDetails.executedPrice),
        ladderQuantity,
        null,
        convertToCurrency(orderObject.order_open_price),
        null,
        convertToUnits(orderObject.order_units),
        convertToCurrency(ladderStepSize),
        convertToUnits(ladderDefaultBuySellQty)
      );

      const limitOrderBuyPrice = result[2];
      const limitOrderBuyQty = result[3];
      const limitOrderSellPrice = result[0];
      const limitOrderSellQty = result[1];

      await create_user_activity(
        `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const orderValidationDetails = await handleLimitOrdersValidations(
        orderObject.order_id,
        orderObject.order_user_id,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        res
      );

      await handleLimitOrders(
        orderObject.order_id,
        orderObject.order_user_id,
        createdTradeDetails.data.trade_id,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        orderValidationDetails.tradesToSettle,
        res
      );
    } else if (
      isInitialBuy == false &&
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "SELL" &&
      orderObject.order_follow_up == "WITHDRAW_CASH"
    ) {
      const oldLadderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true });
      const withdrawCashKey = `withdrawCash-${orderObject.order_ladder_id}`;
      const value = await getWithdrawCashValue(withdrawCashKey);
      await deleteWithdrawCashValue(withdrawCashKey);
      const stm = new Stm();
      const calculatedWithdrawCashValues = stm.calculateWithdrawCashFromLadderValues(convertToCurrency(value.cashWithdraw), orderObject.order_open_price, oldLadderDetails, brokerOrderDetails.executedPrice);

      const actualCashWithDrawn = convertToCurrency(value.cashWithdraw) - convertToCurrency(calculatedWithdrawCashValues.cashToBeReturned);

      calculatedWithdrawCashValues.newCashAllocated = actualCashWithDrawn + convertToCurrency(oldLadderDetails.lad_cash_allocated)
      calculatedWithdrawCashValues.k = convertToCurrency(calculatedWithdrawCashValues.newTargetPrice) / convertToCurrency(calculatedWithdrawCashValues.newInitialBuyPrice);
      calculatedWithdrawCashValues.na = convertToCurrency(calculatedWithdrawCashValues.newNumberOfStepsAbove);
      calculatedWithdrawCashValues.nb = convertToCurrency(calculatedWithdrawCashValues.newNumberOfStepsBelow);

      const ladderDetails = await updateLadderDetailsForAddCashOrWithdrawCash(calculatedWithdrawCashValues, oldLadderDetails);

      await create_user_activity(
        `Calculate cash withdrawn for ladder: ${orderObject.order_ladder_id}: actualCashWithDrawn :${actualCashWithDrawn}`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await dd_user_account_details.decrement(
        {
          account_unallocated_cash: actualCashWithDrawn,
          account_cash_for_new_ladders: actualCashWithDrawn,
        },
        {
          where: {
            account_user_id: orderObject.order_user_id,
            isAccountDetailsDeleted: false,
            account_trading_mode: ladderDetails.lad_trading_mode,
          },
        }
      );

      let type = `SELL Trade Execute`;
      let jsonData = {};

      const trade = await dd_trades.findOne({
        where: {
          trade_ladder_id: orderObject.order_ladder_id,
          trade_status: "UNSETTLED",
        },
        order: [["createdAt", "DESC"]],
        raw: true,
      });

      const purchasePrice = trade.trade_execution_price;

      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = order.tickerId;
      jsonData.sellQuantity = order.units;
      jsonData.profit = (
        -order.units *
        (convertToCurrency(brokerOrderDetails.executedPrice) -
          convertToCurrency(purchasePrice))
      ).toFixed(2);
      const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
        raw: true,
      });
      await create_user_activity(
        `${orderDetails.order_stock_name} Sell Order Executed.`,
        order.userId,
        orderObject.order_ladder_id,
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
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
        order.price,
        ladderDetails.lad_default_buy_sell_quantity,
        ladderDetails.lad_step_size,
        order.units,
        ladderDetails.future_stock_to_buy,
        true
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

      const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
        ladderDetails,
        brokerOrderDetails.executedUnits,
        currentFutureStockToBuy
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
        `Extra cash generated for fomo sell order ${order.id} : ${extraCashGenerated}.`,
        order.userId,
        orderObject.order_ladder_id,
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
          orderObject.order_ladder_id,
          extraCashGenerated,
          res
        );

      await updateOrderTradesParameters(
        orderObject.order_id,
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );

      await updateOrdersTradePerformanceParameters(
        orderObject.order_id,
        totalRealizedProfit,
        res
      );
      const orderTradeData = await updateOrdersTradeRelationParameters(
        orderObject.order_id,
        null,
        orderObject.order_ladder_id,
        null,
        res
      );

      await updateOrderStatusParameters(
        orderObject.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderObject.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
        res,
        false,
        cashNeededForCurrentOrder
      );
      await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
      await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
      await updateOrderPerformanceParameters(
        orderObject.order_id,
        totalRealizedProfit,
        extraCashGenerated,
        res
      );

      const previousTradeId = await findPreviousTradeId(
        orderObject.order_ladder_id,
        orderObject.order_user_id,
        res
      );


      const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
      const differenceInPrevAndCurrentcashNeededOfALadder =
        cashNeededForCurrentOrder - cashNeededForPreviousOrder;

      await updateLadderStatusParameters(
        orderObject.order_ladder_id,
        cashGain,
        brokerOrderDetails.executedPrice,
        orderObject.order_units,
        true,
        orderObject.order_open_price,
        cashNeededForCurrentOrder,
        res,
        brokerOrderDetails,
        currentFutureStockToBuy
      );

      await updateLadderRelationParameters(
        orderObject.order_ladder_id,
        previousTradeId,
        null,
        res
      );

      await updateLadderPerformanceParameters(
        orderObject.order_ladder_id,
        extraCashGenerated,
        totalRealizedProfit,
        res
      );

      await updateLadderCalculatedParameters(
        orderObject.order_ladder_id,
        totalUnsoldStockCashGain,
        res
      );

      await updateOrdersTradeRelationParameters(
        orderObject.order_id,
        previousTradeId,
        null,
        null,
        res
      );

      await updateLadderRecentOrderAndPrevNextParameters(
        orderObject.order_ladder_id,
        orderObject.order_id
      );

      const positionDetails = await createOrUpdatePosition(
        cashGain,
        brokerOrderDetails.executedUnits,
        totalRealizedProfit,
        extraCashGenerated,
        orderObject,
        totalUnsoldStockCashGain,
        res,
        brokerOrderDetails
      );

      await updateAccountPerformanceParameters(
        orderObject,
        totalRealizedProfit,
        extraCashGenerated
      );
      const accountUpdateObj = {
        oldLadderCashLeft: ladderDetails.lad_cash_left,
        cashGain: cashGain,
        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
        ladderOldCashGain: ladderDetails.lad_cash_gain,
      }
      await updateAccountCalculatedValuesParameters(
        orderObject,
        totalUnsoldStockCashGain,
        differenceInPrevAndCurrentcashNeededOfALadder,
        accountUpdateObj
      );

      await updateTradeRelationParameters(
        previousTradeId,
        positionDetails.postn_id,
        res
      );

      const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
        orderObject.order_ladder_id
      );

      const ladderQuantity = await fetchLadderQuantity(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderStepSize = await fetchLadderStepSize(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching step size of ladder ${orderObject.order_ladder_id} : ${ladderStepSize}`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const result = stm.checkWithPrice(
        convertToCurrency(brokerOrderDetails.executedPrice),
        ladderQuantity,
        convertToCurrency(orderObject.order_open_price),
        null,
        Math.abs(convertToUnits(orderObject.order_units)),
        null,
        convertToCurrency(ladderStepSize),
        convertToUnits(ladderDefaultBuySellQty)
      );

      const limitOrderBuyPrice = result[2];
      const limitOrderBuyQty = result[3];
      const limitOrderSellPrice = result[0];
      const limitOrderSellQty = result[1];

      await create_user_activity(
        `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const orderValidationDetails = await handleLimitOrdersValidations(
        orderObject.order_id,
        orderObject.order_user_id,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        res
      );

      await handleLimitOrders(
        orderObject.order_id,
        orderObject.order_user_id,
        previousTradeId,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        orderValidationDetails.tradesToSettle,
        res
      );
    }

    return { rejectedOrdersList: rejectedOrders };
  } catch (error) {
    console.log(error);
    // throw new Error("Fomo order Error: ", error);
  }
};

const executeOrderForSimulation = async (
  orderList,
  isInitialBuy,
  res,
  userId,
  tradingMode,
  recursion = false
) => {
  try {
    console.log("orderList111", orderList);
    console.log("isInitialBuy", isInitialBuy);
    console.log("here is the tradingMode", tradingMode, userId);

    await checkSellOrderForPositionReachedToSimulatedPrice(
      userId,
      tradingMode,
      res
    );

    await checkSellOrderForLadder(userId, tradingMode, res);

    // const checkPartialOrderExecuted =
    //   await checkPartialOrderReachedToTheirExecutedPrice(userId, res);

    await checkPartialOrderReachedToTheirExecutedPrice(userId, res);

    // if (checkPartialOrderExecuted) {
    //   console.log("checkPartialOrderExecuted", checkPartialOrderExecuted);
    //   return { rejectedOrdersList: [] };
    // }

    if (orderList.length === 0) {
      return { rejectedOrdersList: [] };
    }

    let rejectedOrders = [];
    for (const orderObject of orderList) {
      console.log("orderlist  is here", recursion, orderObject.order_id);
      const order = {
        id: orderObject.order_id,
        units: orderObject.order_units,
        price: orderObject.order_open_price,
        productType: "LIMIT",
        orderType: orderObject.order_type,
        tickerId: orderObject.order_ticker_id,
        userId: orderObject.order_user_id,
        tradingMode: tradingMode,
      };
      const tickerData = { tickerId: orderObject.order_ticker_id }
      const price = await getCurrentPriceBasedOnTradingMode(orderObject.order_trading_mode, tickerData, orderObject.order_user_id);
      await create_user_activity(
        `Price changed. Retrieved Market price (${convertToCurrency(
          price
        ).toFixed(2)}) for ${orderObject.order_stock_name} (${orderObject.order_exchange}).`,
        userId,
        orderObject.order_ladder_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      console.log("Selected Price:", price, orderObject);

      const ladderDetails = await dd_ladders_implementation.findByPk(
        orderObject.order_ladder_id,
        {
          raw: true,
        }
      );

      await create_user_activity(
        `Retrieved ladder ${ladderDetails.lad_id} for comparing market price and ladder target price`,
        userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );
      console.log("Price and the ladderDetails", price, ladderDetails);

      const stm = new Stm();
      if (parseInt(price) < parseInt(ladderDetails.lad_target_price)) {
        // if (
        //   orderObject.order_type == "SELL" &&
        //   orderObject.order_follow_up == "Buy&Sell"
        // ) {
        //   const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
        //     orderObject.order_ladder_id
        //   );

        //   const ladderQuantity = await fetchLadderQuantity(
        //     orderObject.order_ladder_id
        //   );

        //   if (ladderQuantity > ladderDefaultBuySellQty) {
        //     const { isSellOrderExecuted } =
        //       await checkRecentTradeUnitWithSellOrderUnits(
        //         orderObject,
        //         ladderDetails,
        //         userId,
        //         price,
        //         orderObject.order_ladder_id,
        //         res
        //       );

        //     if (isSellOrderExecuted) {
        //       continue;
        //     }
        //   }
        // }

        await create_user_activity(
          `Checking if ${orderObject.order_type
          } order is executable. \nIs market price (${convertToCurrency(
            price
          ).toFixed(2)}) has reached to ${orderObject.order_type} order ${orderObject.order_id
          } price (${convertToCurrency(orderObject.order_open_price).toFixed(
            2
          )}).`,
          userId,
          ladderDetails.lad_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const brokerOrderDetails = await simulatedBroker(order);

        console.log("BrokerOrderDetails is", brokerOrderDetails);
        if (brokerOrderDetails.status == "Rejected") {
          await create_user_activity(
            `${orderObject.order_type} order ${orderObject.order_id
            } is not executed. Because market price (${convertToCurrency(
              price
            ).toFixed(2)}) ${orderObject.order_type == "BUY"
              ? "is not smaller than or equal"
              : "is not greater than or equal"
            } to ${orderObject.order_type} price (${convertToCurrency(
              orderObject.order_open_price
            ).toFixed(2)}).`,
            userId,
            ladderDetails.lad_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );
          if (ladderDetails.lad_current_quantity != 0) {
            rejectedOrders.push({
              order_id: orderObject.order_id,
              order_type: orderObject.order_type,
            });
          }
        }

        if (
          orderObject.order_follow_up == "replicate_trade_no_follow_up" &&
          brokerOrderDetails.status == "Executed"
        ) {
          const initialBuy = false;
          await handleExecutionOfReplicateTradeOrder(
            orderObject,
            ladderDetails,
            brokerOrderDetails,
            initialBuy,
            order,
            userId,
            res
          );
          continue;
        } else if (
          orderObject.order_follow_up == "reduce_trade_no_follow_up" &&
          brokerOrderDetails.status == "Executed"
        ) {
          const initialBuy = false;
          await handleExecutionOfReduceTradeOrder(
            orderObject,
            ladderDetails,
            brokerOrderDetails,
            initialBuy,
            order,
            userId,
            res
          );
          continue;
        } else if (
          orderObject.order_follow_up == "MODIFY_TARGET" &&
          brokerOrderDetails.status == "Executed"
        ) {
          await handleExecutionOfModifyTargetOrder(
            orderObject,
            ladderDetails,
            brokerOrderDetails,
            order,
            userId,
            res
          );
          continue;
        }
        else if (
          (orderObject.order_follow_up == "ADD_CASH" || orderObject.order_follow_up == "WITHDRAW_CASH") &&
          brokerOrderDetails.status == "Executed"
        ) {
          await executeOrderForFomoBuySellOrder(
            orderObject,
            ladderDetails.lad_id,
            res,
            userId,
            ladderDetails.lad_trading_mode,
            isInitialBuy
          );
          continue;
        }

        if (
          isInitialBuy == true &&
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "BUY" //3631 -3994 --> 37
        ) {
          // await scheduleCronJob(
          //   userId,
          //   orderObject.order_ladder_id,
          //   res,
          //   orderObject.order_id
          // );

          let type = `BUY Trade Execute`;
          let jsonData = {};

          jsonData.trade_exe_price = convertToCurrency(
            brokerOrderDetails.executedPrice
          );
          jsonData.ticketNumber = order.id;
          jsonData.buyQuantity = order.units;

          await create_user_activity(
            `${orderObject.order_stock_name} (${orderObject.order_exchange}) BUY Order Executed.`,
            order.userId,
            orderObject.order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          const initial_order_executed_time = new Date();
          await dd_ladders_implementation.update(
            { lad_initial_order_executed_time: initial_order_executed_time },
            { where: { lad_id: ladderDetails.lad_id } }
          );

          const cashGain = await calculateCashGain(
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice
          );

          await create_user_activity(
            `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
            order.price,
            ladderDetails.lad_default_buy_sell_quantity,
            ladderDetails.lad_step_size,
            order.units,
            ladderDetails.future_stock_to_buy,
            isInitialBuy
          );

          await create_user_activity(
            `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );
          const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
            ladderDetails,
            brokerOrderDetails.executedUnits,
            currentFutureStockToBuy
          );

          await create_user_activity(
            `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          await updateAccountUnallocatedAndLadderCashAllocated(orderObject, cashGain, cashNeededForCurrentOrder, ladderDetails);

          const extraCashGenerated = 0;

          await create_user_activity(
            `Extra cash generated for initial order ${order.id
            } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          await updateOrdersTradeStatusParameters(
            orderObject.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            "BUY",
            brokerOrderDetails.executedPrice,
            res
          );

          await updateOrdersTradePerformanceParameters(
            orderObject.order_id,
            null,
            res
          );
          const orderTradeData = await updateOrdersTradeRelationParameters(
            orderObject.order_id,
            null,
            orderObject.order_ladder_id,
            null,
            res
          );

          await updateOrderStatusParameters(
            orderObject.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            brokerOrderDetails.executedPrice,
            orderObject.order_lad_current_quantity,
            orderTradeData.trade_total_units, //unsettedUnits
            orderTradeData.ot_order_closed_units,
            orderTradeData.ot_trade_units, //settledUnits
            res,
            isInitialBuy, //true,
            cashNeededForCurrentOrder
          );
          await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
          await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
          await updateOrderPerformanceParameters(
            orderObject.order_id,
            null,
            extraCashGenerated,
            res
          );
          await accountWithDrawCashUpdate({
            tradingMode: tradingMode,
            userId: userId,
            extraCash: extraCashGenerated,
            exeUnits: brokerOrderDetails.executedUnits,
            exePrice: brokerOrderDetails.executedPrice,
          });
          const createdTradeDetails = await createTrade(
            orderObject.order_id,
            cashGain,
            0,
            extraCashGenerated,
            res
          );

          await create_user_activity(
            `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Trade created",
            2,
            null,
            res
          );

          await create_user_activity(
            `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          console.log(
            "cashNeededForCurrentOrder3776",
            orderObject.order_ladder_id
          );

          const cashNeededForPreviousOrder = ladderDetails.lad_cash_needed;

          await create_user_activity(
            `Calculate cash needed for previous order ${cashNeededForPreviousOrder}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );
          const differenceInPrevAndCurrentcashNeededOfALadder =
            cashNeededForCurrentOrder - cashNeededForPreviousOrder;
          if (createdTradeDetails.status == true) {
            await updateLadderStatusParameters(
              createdTradeDetails.data.trade_ladder_id,
              cashGain,
              createdTradeDetails.data.trade_execution_price,
              createdTradeDetails.data.trade_total_units,
              true,
              orderObject.order_open_price,
              cashNeededForCurrentOrder,
              res,
              brokerOrderDetails,
              currentFutureStockToBuy
            );
            await updateLadderRelationParameters(
              createdTradeDetails.data.trade_ladder_id,
              createdTradeDetails.data.trade_id,
              null,
              res
            );
            await updateLadderPerformanceParameters(
              orderObject.order_ladder_id,
              extraCashGenerated,
              null,
              res
            );

            await updateLadderCalculatedParameters(
              orderObject.order_ladder_id,
              cashGain,
              res
            );

            await updateOrdersTradeRelationParameters(
              orderObject.order_id,
              createdTradeDetails.data.trade_id,
              null,
              null,
              res
            );
          }

          await updateLadderRecentOrderAndPrevNextParameters(
            orderObject.order_ladder_id,
            orderObject.order_id
          );

          await updateLadderTimeToRecoverInMonth(orderObject.order_ladder_id);

          const checkTickerPositionExist = await dd_positions.findOne({
            where: {
              postn_ticker_id: orderObject.order_ticker_id,
              postn_user_id: orderObject.order_user_id,
              postn_trading_mode: orderObject.order_trading_mode,
              postn_position_status: "OPEN",
              isDeletedPosition: false,
            },
          });

          const positionDetails = await createOrUpdatePosition(
            cashGain,
            brokerOrderDetails.executedUnits,
            0,
            extraCashGenerated,
            orderObject,
            cashGain,
            res,
            brokerOrderDetails
          );

          if (checkTickerPositionExist) {
            await updateLadderRelationParameters(
              orderObject.order_ladder_id,
              null,
              positionDetails.postn_id,
              res
            );

            const total_tax_cost = await dd_ladders_implementation.sum(
              "total_tax_cost",
              {
                where: {
                  lad_position_id: positionDetails.postn_id,
                  isDeleteLadImp: false,
                },
              }
            );

            const actual_brokerage_cost = await dd_ladders_implementation.sum(
              "actual_brokerage_cost",
              {
                where: {
                  lad_position_id: positionDetails.postn_id,
                  isDeleteLadImp: false,
                },
              }
            );

            await dd_positions.update(
              {
                total_tax_cost: convertToCurrency(total_tax_cost).toFixed(2),
                actual_brokerage_cost: convertToCurrency(
                  actual_brokerage_cost
                ).toFixed(2),
              },
              { where: { postn_id: positionDetails.postn_id } }
            );

            await updateOrdersTradeRelationParameters(
              orderObject.order_id,
              null,
              null,
              positionDetails.postn_id,
              res
            );
            await updateOrderRelationParameters(
              orderObject.order_id,
              positionDetails.postn_id,
              res
            );
          }

          await updateAccountPerformanceParameters(
            orderObject,
            0,
            extraCashGenerated
          );

          const accountUpdateObj = {
            oldLadderCashLeft: ladderDetails.lad_cash_left,
            cashGain: cashGain,
            ladderAllocatedCash: ladderDetails.lad_cash_allocated,
            ladderOldCashGain: ladderDetails.lad_cash_gain,
          }
          await updateAccountCalculatedValuesParameters(
            orderObject,
            cashGain,
            differenceInPrevAndCurrentcashNeededOfALadder,
            accountUpdateObj
          );

          await updateCumulativeExtraCashGenerated(
            orderObject.order_ladder_id,
            orderObject.order_id,
            userId,
            res
          );

          if (createdTradeDetails.status == true) {
            await updateTradeRelationParameters(
              createdTradeDetails.data.trade_id,
              positionDetails.postn_id,
              res
            );
          }

          const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
            orderObject.order_ladder_id
          );

          await create_user_activity(
            `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const ladderStepSize = await fetchLadderStepSize(
            orderObject.order_ladder_id
          );

          await create_user_activity(
            `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const dummyPricesAndQtyObject = stm.checkWithPrice(
            convertToCurrency(price),
            convertToUnits(orderObject.order_units),
            null,
            convertToCurrency(orderObject.order_open_price),
            null,
            convertToUnits(orderObject.order_units),
            convertToCurrency(ladderStepSize),
            convertToUnits(ladderDefaultBuySellQty)
          );
          const limitOrderBuyPrice = dummyPricesAndQtyObject[2];
          const limitOrderBuyQty = dummyPricesAndQtyObject[3];
          const limitOrderSellPrice = dummyPricesAndQtyObject[0];
          const limitOrderSellQty = dummyPricesAndQtyObject[1];

          await create_user_activity(
            `Validating new limit orders: \nBuy Price: ${limitOrderBuyPrice} and Buy Quantity: ${limitOrderBuyQty}, \nSell Price: ${limitOrderSellPrice} and Sell Quantity: ${limitOrderSellQty}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          if (createdTradeDetails.status == true) {
            const orderValidationDetails = await handleLimitOrdersValidations(
              orderObject.order_id,
              orderObject.order_user_id,
              limitOrderBuyPrice,
              limitOrderBuyQty,
              limitOrderSellPrice,
              limitOrderSellQty,
              res
            );

            await handleLimitOrders(
              orderObject.order_id,
              orderObject.order_user_id,
              createdTradeDetails.data.trade_id,
              limitOrderBuyPrice,
              limitOrderBuyQty,
              limitOrderSellPrice,
              limitOrderSellQty,
              orderValidationDetails.tradesToSettle,
              res
            );
          }
        } else if (
          isInitialBuy == false &&
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "BUY" // 3998 -  4493
        ) {
          console.log("BUY Order Executed.");
          // await scheduleCronJob(
          //   userId,
          //   orderObject.order_ladder_id,
          //   res,
          //   orderObject.order_id
          // );

          let type = `BUY Trade Execute`;
          let jsonData = {};

          jsonData.trade_exe_price = convertToCurrency(
            brokerOrderDetails.executedPrice
          );
          jsonData.ticketNumber = order.id;
          jsonData.buyQuantity = order.units;

          await create_user_activity(
            `${orderObject.order_stock_name} (${orderObject.order_exchange}) BUY Order Executed.`,
            order.userId,
            orderObject.order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          type = `sellOrderClosed`;

          const cashGain = await calculateCashGain(
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice
          );

          await create_user_activity(
            `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
            order.price,
            ladderDetails.lad_default_buy_sell_quantity,
            ladderDetails.lad_step_size,
            order.units,
            ladderDetails.future_stock_to_buy,
          );

          await create_user_activity(
            `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
            ladderDetails,
            brokerOrderDetails.executedUnits,
            currentFutureStockToBuy
          );

          await create_user_activity(
            `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const extraCashGenerated = stm.calculateExtraCashGenerated(
            ladderDetails.lad_cash_needed,
            cashGain,
            cashNeededForCurrentOrder
          );

          await create_user_activity(
            `Extra cash generated for order ${order.id} : ${convertToCurrency(
              extraCashGenerated
            ).toFixed(2)}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          await updateOrdersTradeStatusParameters(
            orderObject.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            "BUY",
            brokerOrderDetails.executedPrice,
            res
          );
          await updateOrdersTradePerformanceParameters(
            orderObject.order_id,
            null,
            res
          );
          const orderTradeData = await updateOrdersTradeRelationParameters(
            orderObject.order_id,
            null,
            orderObject.order_ladder_id,
            null,
            res
          );

          await updateOrderStatusParameters(
            orderObject.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            brokerOrderDetails.executedPrice,
            orderObject.order_lad_current_quantity,
            orderTradeData.trade_total_units, //unsettedUnits
            orderTradeData.ot_order_closed_units,
            orderTradeData.ot_trade_units,
            res,
            false,
            cashNeededForCurrentOrder
          );
          await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
          await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
          await updateOrderPerformanceParameters(
            orderObject.order_id,
            null,
            extraCashGenerated,
            res
          );
          await accountWithDrawCashUpdate({
            tradingMode: tradingMode,
            userId: userId,
            extraCash: extraCashGenerated,
            exeUnits: brokerOrderDetails.executedUnits,
            exePrice: brokerOrderDetails.executedPrice,
          });
          console.log("Updating cumulative extra cash generated.");
          await updateCumulativeExtraCashGenerated(
            orderObject.order_ladder_id,
            orderObject.order_id,
            userId,
            res
          );

          const createdTradeDetails = await createTrade(
            orderObject.order_id,
            cashGain,
            0,
            extraCashGenerated,
            res
          );

          await create_user_activity(
            `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Trade created",
            2,
            null,
            res
          );

          await create_user_activity(
            `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          console.log(
            "cashNeededForCurrentOrder3776",
            orderObject.order_ladder_id
          );

          const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);

          await create_user_activity(
            `Calculate cash needed for previous order ${cashNeededForPreviousOrder}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );
          const differenceInPrevAndCurrentcashNeededOfALadder =
            cashNeededForCurrentOrder - cashNeededForPreviousOrder;
          if (createdTradeDetails.status == true) {
            await updateLadderStatusParameters(
              createdTradeDetails.data.trade_ladder_id,
              cashGain,
              createdTradeDetails.data.trade_execution_price,
              createdTradeDetails.data.trade_total_units,
              true,
              orderObject.order_open_price,
              cashNeededForCurrentOrder,
              res,
              brokerOrderDetails,
              currentFutureStockToBuy
            );

            await updateLadderRelationParameters(
              createdTradeDetails.data.trade_ladder_id,
              createdTradeDetails.data.trade_id,
              null,
              res
            );

            await updateLadderPerformanceParameters(
              orderObject.order_ladder_id,
              extraCashGenerated,
              null,
              res
            );

            await updateLadderCalculatedParameters(
              orderObject.order_ladder_id,
              cashGain,
              res
            );

            await updateOrdersTradeRelationParameters(
              orderObject.order_id,
              createdTradeDetails.data.trade_id,
              null,
              null,
              res
            );
          }

          await updateLadderRecentOrderAndPrevNextParameters(
            orderObject.order_ladder_id,
            orderObject.order_id
          );

          await updateLadderTimeToRecoverInMonth(orderObject.order_ladder_id);

          const positionDetails = await createOrUpdatePosition(
            cashGain,
            brokerOrderDetails.executedUnits,
            0,
            extraCashGenerated,
            orderObject,
            cashGain,
            res,
            brokerOrderDetails
          );

          console.log("positionDetails", positionDetails);
          await updateAccountPerformanceParameters(
            orderObject,
            0,
            extraCashGenerated
          );
          const accountUpdateObj = {
            oldLadderCashLeft: ladderDetails.lad_cash_left,
            cashGain: cashGain,
            ladderAllocatedCash: ladderDetails.lad_cash_allocated,
            ladderOldCashGain: ladderDetails.lad_cash_gain,
          }

          await updateAccountCalculatedValuesParameters(
            orderObject,
            cashGain,
            differenceInPrevAndCurrentcashNeededOfALadder,
            accountUpdateObj
          );
          if (createdTradeDetails.status == true) {
            await updateTradeRelationParameters(
              createdTradeDetails.data.trade_id,
              positionDetails.postn_id,
              res
            );
          }

          const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
            orderObject.order_ladder_id
          );

          await create_user_activity(
            `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const ladderStepSize = await fetchLadderStepSize(
            orderObject.order_ladder_id
          );

          await create_user_activity(
            `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const ladderQuantity = await fetchLadderQuantity(
            orderObject.order_ladder_id
          );

          await create_user_activity(
            `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const tickerActualPrice =
            await getSimulatedCurrentPriceWithTickerAndTickerId(
              orderObject.order_ticker_id,
              orderObject.order_user_id,
              orderObject.order_trading_mode
            );
          const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
            orderObject.order_ladder_id,
            orderObject.order_id,
            "BUY",
            res
          );

          const orderToCancel = await dd_orders.findOne({
            where: {
              order_ladder_id: ladderDetails.lad_id,
              previous_ladder_order_id: orderObject.previous_ladder_order_id,
              order_status: "OPEN",
              order_id: { [Op.ne]: orderObject.order_id },
              isDeletedOrders: false
            },
            raw: true,
          });

          console.log("____orderToCancel____", orderToCancel);


          if (orderToCancel) {
            await create_user_activity(
              `Order to cancel is ${orderToCancel.order_id}.`,
              userId,
              ladderDetails.lad_id,
              {},
              "Calculate Details",
              2,
              null,
              res
            );
            await cancelSimulatedOrder(
              orderToCancel.order_id,
              res,
              orderObject.order_id
            );

            type = `sellOrderClosed`;
            await create_user_activity(
              `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) Sell Order Closed. ${orderToCancel.order_id}`,
              order.userId,
              orderObject.order_ladder_id,
              jsonData,
              type,
              1,
              null,
              res
            );
          }

          let price = null;
          if (tradingMode == "SIMULATION-PAPER") {
            price = tickerActualPrice[0].us_simulated_price;
          } else if (tradingMode == "REALTIME-PAPER") {
            price = tickerActualPrice[0].us_ltp_provided_by_broker;
          } else if (tradingMode == "REAL") {
            price = tickerActualPrice[0].us_ltp_provided_by_broker;
          }
          const result = stm.checkWithPrice(
            convertToCurrency(price),
            ladderQuantity,
            ladderOpenOrderDetails.sellPrice,
            ladderOpenOrderDetails.buyPrice,
            Math.abs(ladderOpenOrderDetails.sellQty),
            ladderOpenOrderDetails.buyQty,
            ladderStepSize,
            ladderDefaultBuySellQty
          );
          console.log("Price check result:", result);
          await create_user_activity(
            `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
            userId,
            ladderDetails.lad_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          console.log("here is the result", result);
          if (createdTradeDetails.status == true) {
            if (result[4] == true) {
              const limitOrderBuyPrice = result[2];
              const limitOrderBuyQty = result[3];
              const limitOrderSellPrice = result[0];
              const limitOrderSellQty = result[1];

              const orderValidationDetails = await handleLimitOrdersValidations(
                orderObject.order_id,
                orderObject.order_user_id,
                limitOrderBuyPrice,
                limitOrderBuyQty,
                limitOrderSellPrice,
                limitOrderSellQty,
                res
              );
              console.log("Order Validation Details:", orderValidationDetails);

              // fetch other cancel order using previous orderId

              const orderListCreated = await handleLimitOrders(
                orderObject.order_id,
                orderObject.order_user_id,
                createdTradeDetails.data.trade_id,
                limitOrderBuyPrice,
                limitOrderBuyQty,
                limitOrderSellPrice,
                limitOrderSellQty,
                orderValidationDetails.tradesToSettle,
                res
              );
              console.log("Order List Created:", orderListCreated);
            }
          }
        } else if (
          isInitialBuy == false &&
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "SELL" //4498 - 4981
        ) {
          // await scheduleCronJob(
          //   userId,
          //   orderObject.order_ladder_id,
          //   res,
          //   orderObject.order_id
          // );

          const trade = await dd_trades.findOne({
            where: {
              trade_ladder_id: orderObject.order_ladder_id,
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
            `${orderObject.order_stock_name} (${orderObject.order_exchange}) Sell Order Executed.`,
            order.userId,
            orderObject.order_ladder_id,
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

          await create_user_activity(
            `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
            order.price,
            ladderDetails.lad_default_buy_sell_quantity,
            ladderDetails.lad_step_size,
            order.units,
            ladderDetails.future_stock_to_buy,
          );

          await create_user_activity(
            `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
            ladderDetails,
            brokerOrderDetails.executedUnits,
            currentFutureStockToBuy
          );

          await create_user_activity(
            `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
            order.userId,
            orderObject.order_ladder_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );

          const extraCashGenerated = stm.calculateExtraCashGenerated(
            ladderDetails.lad_cash_needed,
            cashGain,
            cashNeededForCurrentOrder
          );

          await create_user_activity(
            `Extra cash generated for order ${order.id} : ${extraCashGenerated}.`,
            order.userId,
            orderObject.order_ladder_id,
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
              orderObject.order_ladder_id,
              extraCashGenerated,
              res
            );
          console.log("at line number 3600");
          await updateOrderTradesParameters(
            orderObject.order_id,
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice
          );

          console.log("realizedProfit", totalRealizedProfit);

          await updateOrdersTradePerformanceParameters(
            orderObject.order_id,
            totalRealizedProfit,
            res
          );
          const orderTradeData = await updateOrdersTradeRelationParameters(
            orderObject.order_id,
            null,
            orderObject.order_ladder_id,
            null,
            res
          );

          await updateOrderStatusParameters(
            orderObject.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            brokerOrderDetails.executedPrice,
            orderObject.order_lad_current_quantity,
            orderTradeData.trade_total_units, //total trade units
            orderTradeData.ot_order_closed_units,
            orderTradeData.ot_trade_units,
            res,
            false, //true,
            cashNeededForCurrentOrder
          );
          await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
          await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
          await updateOrderPerformanceParameters(
            orderObject.order_id,
            totalRealizedProfit,
            extraCashGenerated,
            res
          );
          await accountWithDrawCashUpdate({
            tradingMode: tradingMode,
            userId: userId,
            extraCash: extraCashGenerated,
            exeUnits: brokerOrderDetails.executedUnits,
            exePrice: brokerOrderDetails.executedPrice,
          });
          const previousTradeId = await findPreviousTradeId(
            orderObject.order_ladder_id,
            orderObject.order_user_id,
            res
          );

          const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
          const differenceInPrevAndCurrentcashNeededOfALadder =
            cashNeededForCurrentOrder - cashNeededForPreviousOrder;
          console.log("at line number 3650");
          await updateLadderStatusParameters(
            orderObject.order_ladder_id,
            cashGain,
            brokerOrderDetails.executedPrice,
            orderObject.order_units,
            true,
            orderObject.order_open_price,
            cashNeededForCurrentOrder,
            res,
            brokerOrderDetails,
            currentFutureStockToBuy
          );
          console.log("at line number 3661");
          await updateLadderRelationParameters(
            orderObject.order_ladder_id,
            previousTradeId,
            null,
            res
          );
          console.log("at line number 3668");
          await updateLadderPerformanceParameters(
            orderObject.order_ladder_id,
            extraCashGenerated,
            totalRealizedProfit,
            res
          );
          console.log("at line number 3675");
          await updateLadderCalculatedParameters(
            orderObject.order_ladder_id,
            totalUnsoldStockCashGain,
            res
          );
          console.log("at line number 3681");
          await updateOrdersTradeRelationParameters(
            orderObject.order_id,
            previousTradeId,
            null,
            null,
            res
          );
          console.log("at line number 3689");
          await updateLadderRecentOrderAndPrevNextParameters(
            orderObject.order_ladder_id,
            orderObject.order_id
          );

          console.log("at line number 3694");

          await updateLadderTimeToRecoverInMonth(orderObject.order_ladder_id);

          const positionDetails = await createOrUpdatePosition(
            cashGain,
            brokerOrderDetails.executedUnits,
            totalRealizedProfit,
            extraCashGenerated,
            orderObject,
            totalUnsoldStockCashGain,
            res,
            brokerOrderDetails
          );
          console.log("at line number 3704");
          await updateAccountPerformanceParameters(
            orderObject,
            totalRealizedProfit,
            extraCashGenerated
          );
          console.log("at line number 3710");
          const accountUpdateObj = {
            oldLadderCashLeft: ladderDetails.lad_cash_left,
            cashGain: cashGain,
            ladderAllocatedCash: ladderDetails.lad_cash_allocated,
            ladderOldCashGain: ladderDetails.lad_cash_gain,
          }
          await updateAccountCalculatedValuesParameters(
            orderObject,
            totalUnsoldStockCashGain,
            differenceInPrevAndCurrentcashNeededOfALadder,
            accountUpdateObj
          );
          console.log("at line number 3716");
          await updateTradeRelationParameters(
            previousTradeId,
            positionDetails.postn_id,
            res
          );
          console.log("at line number 3722");
          let ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
            orderObject.order_ladder_id
          );

          await create_user_activity(
            `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const ladderStepSize = await fetchLadderStepSize(
            orderObject.order_ladder_id
          );

          await create_user_activity(
            `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const ladderQuantity = await fetchLadderQuantity(
            orderObject.order_ladder_id
          );

          await create_user_activity(
            `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
            order.userId,
            ladderDetails.lad_id,
            {},
            "Fetch Details",
            3,
            null,
            res
          );

          const tickerActualPrice =
            await getSimulatedCurrentPriceWithTickerAndTickerId(
              orderObject.order_ticker_id,
              orderObject.order_user_id,
              orderObject.order_trading_mode
            );
          const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
            orderObject.order_ladder_id,
            orderObject.order_id,
            "SELL",
            res
          );

          const orderToCancel = await dd_orders.findOne({
            where: {
              order_ladder_id: ladderDetails.lad_id,
              previous_ladder_order_id: orderObject.previous_ladder_order_id,
              order_status: "OPEN",
              order_id: { [Op.ne]: orderObject.order_id },
              isDeletedOrders: false
            },
            raw: true,
          });

          console.log("____orderToCancel____", orderToCancel);

          if (orderToCancel) {
            await create_user_activity(
              `Order to cancel is ${orderToCancel.order_id}.`,
              userId,
              ladderDetails.lad_id,
              {},
              "Calculate Details",
              2,
              null,
              res
            );
            await cancelSimulatedOrder(
              orderToCancel.order_id,
              res,
              orderObject.order_id
            );

            type = `buyOrderClosed`;

            await create_user_activity(
              `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) Buy Order Closed. ${orderToCancel.order_id}`,
              order.userId,
              orderObject.order_ladder_id,
              jsonData,
              type,
              1,
              null,
              res
            );
          }

          await updateOrderPerformanceParameters(
            orderObject.order_id,
            totalRealizedProfit,
            extraCashGenerated,
            res
          );

          console.log("at line number 3743");
          const result = stm.checkWithPrice(
            convertToCurrency(price),
            ladderQuantity,
            ladderOpenOrderDetails.sellPrice,
            ladderOpenOrderDetails.buyPrice,
            Math.abs(ladderOpenOrderDetails.sellQty),
            ladderOpenOrderDetails.buyQty,
            ladderStepSize,
            ladderDefaultBuySellQty
          );
          await create_user_activity(
            `Validating new limit order: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
            userId,
            ladderDetails.lad_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );
          console.log("at line number 3754");
          await updateCumulativeExtraCashGenerated(
            orderObject.order_ladder_id,
            orderObject.order_id,
            userId,
            res
          );
          console.log("at line number 3760");
          if (result[4] == true) {
            const limitOrderBuyPrice = result[2];
            let limitOrderBuyQty = result[3];
            const limitOrderSellPrice = result[0];
            let limitOrderSellQty = result[1];

            if (
              ladderQuantity <= ladderDefaultBuySellQty &&
              ladderQuantity != 0
            ) {
              limitOrderSellQty = ladderQuantity;
              limitOrderBuyQty = ladderDefaultBuySellQty;
            }
            console.log("at line number 3774");
            const orderValidationDetails = await handleLimitOrdersValidations(
              orderObject.order_id,
              orderObject.order_user_id,
              limitOrderBuyPrice,
              limitOrderBuyQty,
              limitOrderSellPrice,
              limitOrderSellQty,
              res
            );
            console.log("at line number 3784", orderValidationDetails);

            await handleLimitOrders(
              orderObject.order_id,
              orderObject.order_user_id,
              previousTradeId,
              limitOrderBuyPrice,
              limitOrderBuyQty,
              limitOrderSellPrice,
              limitOrderSellQty,
              orderValidationDetails.tradesToSettle,
              res
            );
          }
        }
      } else {
        await create_user_activity(
          `Checking if ${orderObject.order_type
          } order is executable. \nIs market price (${convertToCurrency(
            price
          ).toFixed(2)}) has reached to ${orderObject.order_type} order ${orderObject.order_id
          } price (${convertToCurrency(orderObject.order_open_price).toFixed(
            2
          )}).`,
          userId,
          ladderDetails.lad_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const brokerOrderDetails = await simulatedBroker(order);

        if (brokerOrderDetails.status == "Rejected") {
          await create_user_activity(
            `${orderObject.order_type} order ${orderObject.order_id
            } is not executed. Because market price (${convertToCurrency(
              price
            ).toFixed(2)}) ${orderObject.order_type == "BUY"
              ? "is not smaller than or equal"
              : "is not greater than or equal"
            } to ${orderObject.order_type} price (${convertToCurrency(
              orderObject.order_open_price
            ).toFixed(2)}).`,
            userId,
            ladderDetails.lad_id,
            {},
            "Calculate Details",
            2,
            null,
            res
          );
        }

        const buyOrder = await dd_orders.findOne({
          where: {
            order_type: "BUY",
            previous_ladder_order_id: orderObject.previous_ladder_order_id,
            order_status: "OPEN",
            order_id: { [Op.ne]: orderObject.order_id },
            isDeletedOrders: false
          },
          attributes: ["order_id"],
          raw: true,
        });

        if (buyOrder) {
          if (
            isInitialBuy == false &&
            brokerOrderDetails.status == "Executed" &&
            brokerOrderDetails.orderType == "SELL"
          ) {
            let type = `SELL Trade Execute`;
            let jsonData = {};

            const trade = await dd_trades.findOne({
              where: {
                trade_ladder_id: orderObject.order_ladder_id,
                trade_status: "UNSETTLED",
              },
              order: [["createdAt", "DESC"]],
              raw: true,
            });

            const purchasePrice = trade.trade_execution_price;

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
            jsonData.level = 1;

            await create_user_activity(
              `${orderObject.order_stock_name} (${orderObject.order_exchange}) Sell Order Executed.`,
              order.userId,
              orderObject.order_ladder_id,
              jsonData,
              type,
              res
            );

            const cashGain = await calculateCashGain(
              brokerOrderDetails.executedUnits,
              brokerOrderDetails.executedPrice
            );

            await create_user_activity(
              `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
              order.userId,
              orderObject.order_ladder_id,
              {},
              "Calculate Details",
              2,
              null,
              res
            );

            const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
              order.price,
              ladderDetails.lad_default_buy_sell_quantity,
              ladderDetails.lad_step_size,
              order.units,
              ladderDetails.future_stock_to_buy,
            );

            await create_user_activity(
              `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
              order.userId,
              orderObject.order_ladder_id,
              {},
              "Calculate Details",
              2,
              null,
              res
            );

            const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
              ladderDetails,
              brokerOrderDetails.executedUnits,
              currentFutureStockToBuy
            );

            await create_user_activity(
              `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
              order.userId,
              orderObject.order_ladder_id,
              {},
              "Calculate Details",
              2,
              null,
              res
            );

            const extraCashGenerated = stm.calculateExtraCashGenerated(
              ladderDetails.lad_cash_needed,
              cashGain,
              cashNeededForCurrentOrder
            );

            const { totalRealizedProfit, totalUnsoldStockCashGain } =
              await calculateRealizedProfitAndUnsoldStocksCashGain(
                brokerOrderDetails.executedUnits,
                brokerOrderDetails.executedPrice,
                orderObject.order_ladder_id,
                extraCashGenerated,
                res
              );

            await updateOrderTradesParameters(
              orderObject.order_id,
              brokerOrderDetails.executedUnits,
              brokerOrderDetails.executedPrice
            );

            await updateOrdersTradePerformanceParameters(
              orderObject.order_id,
              totalRealizedProfit,
              res
            );
            const orderTradeData = await updateOrdersTradeRelationParameters(
              orderObject.order_id,
              null,
              orderObject.order_ladder_id,
              null,
              res
            );

            await updateOrderStatusParameters(
              orderObject.order_id,
              "CLOSED",
              brokerOrderDetails.executedUnits,
              cashGain,
              brokerOrderDetails.executedPrice,
              orderObject.order_lad_current_quantity,
              orderTradeData.trade_total_units, //total trade units
              orderTradeData.ot_order_closed_units,
              orderTradeData.ot_trade_units,
              res,
              false,
              cashNeededForCurrentOrder
            );
            await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
            await updateNumberOfTradesCountOfLadder(
              orderObject.order_ladder_id
            );
            await updateOrderPerformanceParameters(
              orderObject.order_id,
              totalRealizedProfit,
              extraCashGenerated,
              res
            );
            await accountWithDrawCashUpdate({
              tradingMode: tradingMode,
              userId: userId,
              extraCash: extraCashGenerated,
              exeUnits: brokerOrderDetails.executedUnits,
              exePrice: brokerOrderDetails.executedPrice,
            });
            const previousTradeId = await findPreviousTradeId(
              orderObject.order_ladder_id,
              orderObject.order_user_id,
              res
            );

            const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
            const differenceInPrevAndCurrentcashNeededOfALadder =
              cashNeededForCurrentOrder - cashNeededForPreviousOrder;
            await updateLadderStatusParameters(
              orderObject.order_ladder_id,
              cashGain,
              orderObject.order_execution_price,
              orderObject.order_units,
              true,
              orderObject.order_open_price,
              cashNeededForCurrentOrder,
              res,
              brokerOrderDetails,
              currentFutureStockToBuy
            );
            await updateLadderRelationParameters(
              orderObject.order_ladder_id,
              previousTradeId,
              null,
              res
            );

            await updateLadderPerformanceParameters(
              orderObject.order_ladder_id,
              extraCashGenerated,
              totalRealizedProfit,
              res
            );

            await updateLadderCalculatedParameters(
              orderObject.order_ladder_id,
              totalUnsoldStockCashGain,
              res
            );

            await updateOrdersTradeRelationParameters(
              orderObject.order_id,
              previousTradeId,
              null,
              null,
              res
            );

            await updateLadderRecentOrderAndPrevNextParameters(
              orderObject.order_ladder_id,
              orderObject.order_id
            );

            const positionDetails = await createOrUpdatePosition(
              cashGain,
              brokerOrderDetails.executedUnits,
              totalRealizedProfit,
              extraCashGenerated,
              orderObject,
              totalUnsoldStockCashGain,
              res,
              brokerOrderDetails
            );

            await updateAccountPerformanceParameters(
              orderObject,
              totalRealizedProfit,
              extraCashGenerated
            );
            const accountUpdateObj = {
              oldLadderCashLeft: ladderDetails.lad_cash_left,
              cashGain: cashGain,
              ladderAllocatedCash: ladderDetails.lad_cash_allocated,
              ladderOldCashGain: ladderDetails.lad_cash_gain,
            }
            await updateAccountCalculatedValuesParameters(
              orderObject,
              totalUnsoldStockCashGain,
              differenceInPrevAndCurrentcashNeededOfALadder,
              accountUpdateObj
            );

            await updateTradeRelationParameters(
              previousTradeId,
              positionDetails.postn_id,
              res
            );
            const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
              orderObject.order_ladder_id,
              orderObject.order_id,
              "SELL",
              res
            );

            const orderToCancel = await dd_orders.findOne({
              where: {
                order_ladder_id: ladderDetails.lad_id,
                previous_ladder_order_id: orderObject.previous_ladder_order_id,
                order_status: "OPEN",
                order_id: { [Op.ne]: orderObject.order_id },
                isDeletedOrders: false
              },
              raw: true,
            });

            if (orderToCancel) {
              await create_user_activity(
                `Order to cancel is ${orderToCancel.order_id}.`,
                userId,
                ladderDetails.lad_id,
                {},
                "Calculate Details",
                2,
                null,
                res
              );
              await cancelSimulatedOrder(
                orderToCancel.order_id,
                res,
                orderObject.order_id
              );

              type = `buyOrderClosed`;

              await create_user_activity(
                `${orderObject.order_stock_name} (${orderObject.order_exchange}) Buy Order Closed. ${orderToCancel.order_id}`,
                order.userId,
                orderObject.order_ladder_id,
                jsonData,
                type,
                1,
                null,
                res
              );
            }

            await updateCumulativeExtraCashGenerated(
              orderObject.order_ladder_id,
              orderObject.order_id,
              userId,
              res
            );



            if (ladderDetails.continue_trading_after_hitting_target_price == 1) {
              const currentPrice =
                convertToCurrency(ladderDetails.lad_target_price) -
                convertToCurrency(ladderDetails.lad_step_size);
              console.log(
                "here is the currentPrice and ladTargetPrice",
                convertToCurrency(ladderDetails.lad_target_price) -
                convertToCurrency(ladderDetails.lad_step_size),
                convertToCurrency(ladderDetails.lad_target_price),
                convertToCurrency(ladderDetails.lad_step_size),
                currentPrice
              );
              console.log("here is the sellOrder", orderObject);

              const ladderQuantity = await fetchLadderQuantity(
                orderObject.order_ladder_id
              );
              const ladderStepSize = await fetchLadderStepSize(
                orderObject.order_ladder_id
              );

              const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
                orderObject.order_ladder_id
              );

              const result = stm.checkWithPrice(
                convertToCurrency(currentPrice),
                ladderQuantity,
                ladderOpenOrderDetails.sellPrice,
                ladderOpenOrderDetails.buyPrice,
                Math.abs(ladderOpenOrderDetails.sellQty),
                ladderOpenOrderDetails.buyQty,
                ladderStepSize,
                ladderDefaultBuySellQty
              );

              if (result[4] == true) {
                const limitOrderBuyPrice = result[2];
                let limitOrderBuyQty = result[3];
                const limitOrderSellPrice = result[0];
                let limitOrderSellQty = result[1];

                console.log("limitOrderBuyPrice, limitOrderBuyQty,limitOrderSellPrice, limitOrderSellQty", limitOrderBuyPrice, limitOrderBuyQty, limitOrderSellPrice, limitOrderSellQty);
                console.log("result_______________", result);

              } else {
                const limitOrderBuyPrice = result[2];
                let limitOrderBuyQty = result[3];
                const buyOrderObject = {
                  order_type: "BUY",
                  order_status: "OPEN",
                  order_ladder_name: orderObject.order_ladder_name,
                  order_user_id: orderObject.order_user_id,
                  order_position_id: orderObject.order_position_id,
                  order_ladder_id: orderObject.order_ladder_id,
                  order_automated: 1,
                  order_open_price: limitOrderBuyPrice,
                  order_trading_mode: orderObject.order_trading_mode,
                  order_units: limitOrderBuyQty,
                  order_closed_units: 0,
                  order_cash_gain: 0,
                  order_realized_profit: 0,
                  order_exchange: orderObject.order_exchange,
                  order_ticker_id: orderObject.order_ticker_id,
                  order_stock_name: orderObject.order_stock_name,
                  previous_ladder_order_id: orderObject.order_id,
                  cumulative_executed_orders:
                    orderObject.cumulative_executed_orders + 1,
                  order_settled_trade_units: 0,
                  order_unsettled_trade_units: 0,
                  order_lad_unsold_stocks_cash_gain: 0.0,
                };

                const buyOrderDetails = await createOrder(
                  buyOrderObject,
                  orderObject.order_trading_mode
                );

                await createBuyOrderTradeRelationForZeroHolding(buyOrderDetails, ladderDetails);

                type = `Open Order`;
                jsonData = {};
                jsonData.buy_entry = convertToCurrency(
                  buyOrderDetails.createOrderList[0].order_open_price
                );
                jsonData.buyQuantity = convertToUnits(
                  ladderDetails.lad_default_buy_sell_quantity
                );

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

                return { rejectedOrdersList: rejectedOrders };
              }
            } else {
              const lad_inactivate_time = new Date();
              await dd_ladders_implementation.update(
                {
                  lad_status: "INACTIVE",
                  lad_inactivate_time: lad_inactivate_time,
                },
                { where: { lad_id: orderObject.order_ladder_id } }
              );
              return { rejectedOrdersList: rejectedOrders };
            }
          }


        } else {
          return { rejectedOrdersList: rejectedOrders };
        }
      }
    }
    return { rejectedOrdersList: rejectedOrders };
  } catch (error) {
    console.error("here is the error in executeOrderForSimulation", error);
    throw error;
  }
};

const handleOrderExecution = async () => {
  try {
  } catch (error) {
    return errorResponse(res, 500);
  }
};

const fetchAllOpenOrder = async (userId, tradingMode, tickerName) => {
  try {
    let orderList;
    if (tickerName == null) {
      orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          isDeletedOrders: false,
          order_follow_up: { [Op.ne]: "Cash_holding_order" },
        },
        raw: true,
      });
    } else {
      orderList = await dd_orders.findAll({
        where: {
          order_stock_name: tickerName,
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          isDeletedOrders: false,
          order_follow_up: { [Op.ne]: "Cash_holding_order" },
        },
        raw: true,
      });
    }
    return { orderList: orderList };
  } catch (error) {
    throw error;
  }
};

const fetchOnlyCashHoldingOrder = async (userId, tradingMode, tickerId) => {
  try {
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        order_trading_mode: tradingMode,
        isDeletedOrders: false,
        order_follow_up: "Cash_holding_order",
      },
      raw: true,
    });
    return { orderList: orderList };
  } catch (error) {
    throw error;
  }
};
const fetchAllOpenOrderOfLadder = async (
  userId,
  tradingMode,
  ladderId,
  tickerId,
  res
) => {
  try {
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        order_ladder_id: ladderId,
        order_trading_mode: tradingMode,
        // order_follow_up: "Buy&Sell",
        isDeletedOrders: false,
        order_follow_up: { [Op.ne]: "Cash_holding_order" },

        // [Op.or]: [
        //   { order_follow_up: "Buy&Sell" },
        //   { order_follow_up: "reduce_trade_no_follow_up" },
        //   { order_follow_up: "replicate_trade_no_follow_up" },
        //   { order_follow_up: "MODIFY_TARGET" },
        //   // { order_follow_up: "PARTIAL_NO_FOLLOW_UP" },
        // ],
      },
      raw: true,
    });
    console.log("here is the ladder and order: ", ladderId, orderList);
    return { orderList: orderList };
  } catch (error) {
    console.log("error", error);
    throw error;
    // return errorResponse(res, 500);
  }
};
const fetchAllOpenOrderOfByLadId = async (
  ladderId,
  orderId,
  orderType,
  res
) => {
  try {
    if (orderType == "BUY") {
      const buyOrderDetails = await dd_orders.findByPk(orderId, {
        attributes: ["order_open_price", "order_units", "previous_ladder_order_id"],
        raw: true,
      });

      let sellOrderDetails = await dd_orders.findOne({
        attributes: ["order_open_price", "order_units"],
        where: {
          order_status: "OPEN",
          order_ladder_id: ladderId,
          order_type: "SELL",
          isDeletedOrders: false
        },
        raw: true,
      });

      const ladderDetails = await dd_ladders_implementation.findOne({
        where: {
          lad_id: ladderId,
        },
        raw: true,
      });

      console.log("ladderDetails -----", ladderDetails);

      if (!sellOrderDetails) {
        sellOrderDetails = await dd_orders.findOne({
          where: {
            previous_ladder_order_id: buyOrderDetails?.previous_ladder_order_id || null,
            order_ladder_id: ladderId,
            order_type: "SELL",
            isDeletedOrders: false,
            order_cancelled_by_broker: "NO"
          },
          raw: true
        });

        if (!sellOrderDetails) {
          sellOrderDetails = {
            order_open_price:
              convertToCurrency(buyOrderDetails.order_open_price) +
              convertToCurrency(ladderDetails.lad_step_size),
            order_units: -buyOrderDetails.order_units,
          };
        }

      }

      return {
        buyPrice: convertToCurrency(buyOrderDetails.order_open_price),
        buyQty: convertToUnits(buyOrderDetails.order_units),
        sellPrice: convertToCurrency(sellOrderDetails.order_open_price),
        sellQty: convertToUnits(sellOrderDetails.order_units),
      };
    } else {
      let buyOrderDetails = await dd_orders.findOne({
        attributes: ["order_open_price", "order_units"],
        where: {
          order_status: "OPEN",
          order_ladder_id: ladderId,
          order_type: "BUY",
          isDeletedOrders: false
        },
        raw: true,
      });

      const sellOrderDetails = await dd_orders.findByPk(orderId, {
        attributes: ["order_open_price", "order_units", "previous_ladder_order_id"],
        raw: true,
      });


      if (!buyOrderDetails) {
        buyOrderDetails = await dd_orders.findOne({
          where: {
            previous_ladder_order_id: sellOrderDetails?.previous_ladder_order_id || null,
            order_ladder_id: ladderId,
            order_type: "BUY",
            isDeletedOrders: false,
            order_cancelled_by_broker: "NO"
          },
          raw: true
        });
      }

      console.log("sellOrderDetailshhhhhh", sellOrderDetails);
      return {
        buyPrice: convertToCurrency(buyOrderDetails.order_open_price),
        buyQty: convertToUnits(buyOrderDetails.order_units),
        sellPrice: convertToCurrency(sellOrderDetails.order_open_price),
        sellQty: convertToUnits(sellOrderDetails.order_units),
      };
    }
  } catch (error) {
    console.log("error", error);
    throw error;
    // return errorResponse(res, 500);
  }
};
const cancelSimulatedOrder = async (orderId, res, executedOrderId) => {
  try {
    const order = await dd_orders.findByPk(orderId, {
      raw: true,
    });
    if (executedOrderId) {
      await create_user_activity(
        `Going to cancel order ${orderId} after successfully executing order ${executedOrderId}.`,
        order.order_user_id,
        2707,
        {},
        "Calculate Details",
        2,
        null,
        res
      );
    }
    if (order.order_trading_mode == "REALTIME-PAPER") {
      await removeOrderFromRedisOrderBook(orderId);
    }
    console.log("hello there it is cancelSimulatedOrder speaking", orderId);
    console.log("hello there it is cancelSimulatedOrder speaking", orderId);
    const isOrderTradeCanceled = await dd_orders_trades.update(
      { ot_order_status: "CANCELED" },
      { where: { ot_order_id: orderId } }
    );

    const isOrderCanceled = await dd_orders.update(
      { order_status: "CANCELED" },
      { where: { order_id: orderId } }
    );

    console.log("hello there it is cancelSimulatedOrder speaking", orderId);

    console.log(
      "hello there it is cancelSimulatedOrder speaking with 2",
      isOrderCanceled
    );
  } catch (error) {
    console.log("error", error);
    throw error;
    // return errorResponse(res, 500);
  }
};

const cancelSimulatedOrderOfLadder = async (ladderId, tradingMode, res) => {
  try {
    const isOrderTradeCanceled = await dd_orders_trades.update(
      { ot_order_status: "CANCELED" },
      { where: { ot_ladder_id: ladderId, ot_order_status: "OPEN" } }
    );

    const isOrderCanceled = await dd_orders.update(
      { order_status: "CANCELED" },
      { where: { order_ladder_id: ladderId, order_status: "OPEN" } }
    );
  } catch (error) {
    console.log("error", error);
    throw error;
    // return errorResponse(res, 500, error);
  }
};

const cancelRealOrder = async (orderToCancel) => {
  try {
    console.log("orderToCancel", orderToCancel)
    if (orderToCancel && orderToCancel.broker_uid) {
      const user = {
        broker: "AngelOne",
        userId: orderToCancel.order_user_id,
      };
      const traTradingService = await TradingService.create(user);
      const orderStatusResponse = await traTradingService.getOrderDetails(
        orderToCancel
      );

      console.log("orderStatusResponse", orderStatusResponse);

      if (orderStatusResponse.status == "rejected") {
        await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
      } else {
        const brokerOrderId = orderStatusResponse.orderid;
        if (brokerOrderId == orderToCancel.broker_order_id) {
          const cancelOrderResponse = await traTradingService.cancelOrder(
            orderToCancel
          );
          console.log(cancelOrderResponse, "cancelOrderResponse8142")
          const orderStatusResponse = await traTradingService.getOrderDetails(
            orderToCancel
          );
          if (cancelOrderResponse.status == true && (orderStatusResponse?.orderstatus == "cancelled" || orderStatusResponse?.status == "cancelled")) {
            await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
          }
        }
        else {
          orderToCancel.broker_order_id = brokerOrderId;
          const cancelOrderResponse = await traTradingService.cancelOrder(
            orderToCancel
          );
          console.log(cancelOrderResponse, "cancelOrderResponse8142")
          const orderStatusResponse = await traTradingService.getOrderDetails(
            orderToCancel
          );
          if (cancelOrderResponse.status == true && (orderStatusResponse?.orderstatus == "cancelled" || orderStatusResponse?.status == "cancelled")) {
            await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
          }
        }
      }

      const isValidated = await validateRealTimePriceSocketForRealTrading(orderToCancel.order_user_id)
      if (isValidated) {
        await removeOrderFromRedisOrderBook(orderToCancel.order_id);
      }
    } else {
      if (orderToCancel.order_id) {
        await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
        console.log("Order does not exist to cancel.");
      }
    }
  } catch (error) {
    console.error("here is the error from the cancel real order from the order methods: ", error);
  }
};

const cancelGTTRealOrder = async (orderToCancel) => {
  try {
    if (orderToCancel) {
      const user = {
        broker: "AngelOne",
        userId: orderToCancel.order_user_id,
      };
      const traTradingService = await TradingService.create(user);
      const cancelGttOrderResponse = await traTradingService.cancelGttOrder(
        orderToCancel
      );
      if (cancelGttOrderResponse.status == true) {
        await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
      }
    } else {
      console.log("Order does not exist to cancel.");
    }
  } catch (error) {
    throw error;
  }
};

const cancelRealOrdersDueToSubscription = async (userId) => {
  try {
    const ordersToCancel = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        order_trading_mode: "REAL",
        isDeletedOrders: false,
      },
      raw: true,
    });

    if (ordersToCancel.length === 0) {
      console.log("No open orders found for user:", userId);
    }

    for (const order of ordersToCancel) {
      try {
        const user = {
          broker: "AngelOne",
          userId: order.order_user_id,
        };

        const traTradingService = await TradingService.create(user);

        if (order.is_gtt_order) {
          const cancelGttOrderResponse = await traTradingService.cancelGttOrder(order);
          if (cancelGttOrderResponse?.status === true) {
            await cancelOrderAndOrderTradesDueToSubscription(order.order_id);
            console.log(`GTT order ${order.order_id} cancelled.`);
          }
        } else {
          if (order.broker_uid) {
            const orderStatusResponse = await traTradingService.getOrderDetails(order);
            if (orderStatusResponse?.status === "rejected") {
              await cancelOrderAndOrderTradesDueToSubscription(order.order_id);
              console.log(`Order ${order.order_id} rejected and removed.`);
            } else {
              const cancelOrderResponse = await traTradingService.cancelOrder(order);
              if (cancelOrderResponse?.status === true) {
                await cancelOrderAndOrderTradesDueToSubscription(order.order_id);
                console.log(`Order ${order.order_id} successfully cancelled.`);
              }
            }
          } else {
            await cancelOrderAndOrderTradesDueToSubscription(order.order_id);
            console.log(`Order ${order.order_id} cancelled without broker_uid.`);
          }
        }
      } catch (innerErr) {
        console.error(`Failed to cancel order ${order.order_id}:`, innerErr.message);
      }
    }

  } catch (error) {
    console.error("Error in cancelRealOrdersDueToSubscription: ", error);
    throw error;
  }
}

const recreateRealOrdersDueToSubscription = async (userId) => {
  try {
    console.log("recreateRealOrdersDueToSubscription", userId)

    const recreateOrder = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "CANCELLED_BY_SUBSCRIPTION",
        order_trading_mode: "REAL",
        isDeletedOrders: false,
      },
      raw: true,
    });
    if (recreateOrder.length === 0) {
      console.log("No orders found for this user!");
    }
    const recreateOrderWithoutId = recreateOrder.map(({ order_id, ...rest }) => ({
      ...rest,
      order_status: "OPEN"
    }));

    for (const order of recreateOrderWithoutId) {
      try {
        const user = {
          broker: "AngelOne",
          userId: userId
        }
        const traTradingService = await TradingService.create(user);
        console.log("order", order, "order.is_gtt_order", order.broker_gtt_id, order?.broker_uid)
        if (order?.broker_gtt_id) {
          const gttOrderObject = limitOrderToGtt(order);
          const orderDetails = await createRealTradingOrder(gttOrderObject);
          console.log("orderDetails", orderDetails)

          if (
            orderDetails?.createOrderList &&
            orderDetails?.createOrderList?.[0]?.order_type === "BUY" &&
            orderDetails?.createOrderList?.[0]?.order_status === "OPEN"
          ) {
            await dd_orders_trades.update(
              { ot_order_id: orderDetails?.createOrderList?.[0]?.order_id },
              { where: { ot_order_status: "OPEN", ot_order_type: "BUY", ot_ladder_id: orderDetails?.createOrderList?.[0]?.order_ladder_id, ot_user_id: orderDetails?.createOrderList?.[0]?.order_user_id } }
            )
          }

          if (
            orderDetails?.createOrderList &&
            orderDetails?.createOrderList?.[0]?.order_type === "SELL" &&
            orderDetails?.createOrderList?.[0]?.order_status === "OPEN"
          ) {
            await dd_orders_trades.update(
              { ot_order_id: orderDetails?.createOrderList?.[0]?.order_id },
              { where: { ot_order_status: "OPEN", ot_order_type: "SELL", ot_ladder_id: orderDetails?.createOrderList?.[0]?.order_ladder_id, ot_user_id: orderDetails?.createOrderList?.[0]?.order_user_id } }
            )
          }
        } else {
          if (order?.broker_uid) {
            const recreateBrokerUidOrder = await traTradingService.placeOrder(order);
            console.log("recreateBrokerUidOrder", recreateBrokerUidOrder)
            if (recreateBrokerUidOrder?.status === true) {
              const orderDetails = await dd_orders.findOne({
                where: {
                  broker_uid: recreateBrokerUidOrder?.data?.uniqueorderid
                },
                raw: true,
              });

              if (orderDetails && orderDetails?.order_type == "BUY" && orderDetails?.order_status == "OPEN") {
                await dd_orders_trades.update(
                  { ot_order_id: orderDetails?.order_id },
                  { where: { ot_order_status: "OPEN", ot_order_type: "BUY", ot_ladder_id: orderDetails?.order_ladder_id, ot_user_id: orderDetails?.order_user_id } }
                )
              }

              if (orderDetails && orderDetails?.order_type == "SELL" && orderDetails?.order_status == "OPEN") {
                await dd_orders_trades.update(
                  { ot_order_id: orderDetails?.order_id },
                  { where: { ot_order_status: "OPEN", ot_order_type: "SELL", ot_ladder_id: orderDetails?.order_ladder_id, ot_user_id: orderDetails?.order_user_id } }
                )
              }

            }
          }
        }
      } catch (innerErr) {
        console.error(`Failed to Recreate order ${order.order_id}:`, innerErr);
      }
    }

  } catch (error) {
    throw error;
  }
}

const createRealCashHoldingOrder = async (orderObject) => {
  try {
    console.log("In cash holding order");

    let duplicateOrderList = [];
    let createOrderList = [];

    let isDuplicateOrder = await dd_orders.findOne({
      where: orderObject,
      raw: true,
    });

    console.log("isDuplicateOrder2030", isDuplicateOrder);
    if (isDuplicateOrder != null) {
      duplicateOrderList.push(orderObject);
    } else {
      const user = {
        broker: "AngelOne",
        userId: orderObject.order_user_id,
      };
      const traTradingService = await TradingService.create(user);
      const gttOrderRes = await traTradingService.placeGttOrder(orderObject);
      console.log("gttOrderRes from angelOneCreateRuleMethod", gttOrderRes);

      if (gttOrderRes?.status == true) {
        orderObject.broker_gtt_id = gttOrderRes?.data?.id;

        const orderDetails = await traTradingService.getGttOrderDetails(
          orderObject
        );
        console.log("orderDetails from angelOneListRuleMethod", orderDetails);

        if (
          orderDetails?.status == true &&
          orderDetails?.data?.status == "NEW"
        ) {
          createOrderList.push(orderDetails);
        }
      }
    }
    return {
      status: true,
      duplicateOrderList: duplicateOrderList,
      createOrderList: createOrderList,
    };
  } catch (error) {
    console.log("Error in createRealCashHoldingOrder: ", error);
    throw error;
  }
};

const modifyRealCashHoldingOrder = async (orderObject) => {
  try {
    console.log("modifyRealCashHoldingOrder2070___");

    let createOrderList = [];
    let oldCashHoldingOrder = await dd_orders.findOne({
      where: {
        order_status: "OPEN",
        order_user_id: orderObject.order_user_id,
        order_follow_up: "Cash_holding_order",
        order_ladder_id: orderObject.order_ladder_id,
        isDeletedOrders: false,
      },
      raw: true,
    });

    console.log("oldCashHoldingOrder", oldCashHoldingOrder);

    if (oldCashHoldingOrder) {
      // cancel old order
      await dd_orders.update(
        { order_status: "CANCELED" },
        { where: { order_id: oldCashHoldingOrder.order_id } }
      );
      const ruleDetails = {
        id: oldCashHoldingOrder.broker_gtt_id,
        tradingsymbol: orderObject.order_stock_name,
        exchange: orderObject.order_exchange,
        transactiontype: orderObject.order_type,
        qty: orderObject.order_units,
        triggerprice: orderObject.order_open_price,
      };
      orderObject.previous_ladder_order_id = oldCashHoldingOrder.order_id;
      const response = await angelOneModifyRuleMethod(ruleDetails, orderObject);
      if (response?.status == true) {
        orderObject.broker_gtt_id = response?.data?.id;
        createOrderList.push(orderObject);

        await dd_orders.update(
          {
            order_open_price: orderObject.order_open_price,
            order_units: orderObject.order_units,
          },
          {
            where: {
              order_status: "OPEN",
              broker_gtt_id: orderObject.broker_gtt_id,
              order_ladder_id: orderObject.order_ladder_id,
            },
          }
        );
      }
    }
    else {
      const ladder = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true })

      const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } = cashHoldingOrder(convertToCurrency(ladder.lad_cash_needed), convertToCurrency(ladder.lad_initial_buy_price));
      console.log("actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice", actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice);

      let holdingOrderDetails = {
        order_type: "BUY",
        order_status: "OPEN",
        order_ladder_name: ladder.lad_name,
        order_user_id: orderObject.order_user_id,
        order_position_id: null,
        order_ladder_id: ladder.lad_id,
        order_automated: 1,
        order_open_price: actualLowerBuyOrderPrice,
        order_trading_mode: orderObject.order_trading_mode,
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
      //create order
      if (orderObject.order_trading_mode == "REAL") {
        await createRealCashHoldingOrder(holdingOrderDetails);
      }

    }
    return {
      status: true,
      createOrderList: createOrderList,
    };
  } catch (error) {
    console.log("Error in modifyRealCashHoldingOrder: ", error);
    // throw error;
  }
};
const multipleOfTick = async (orderId) => {
  const orderObject = await dd_orders.findOne({ where: { order_id: orderId } });

  const isGreaterthan250 = orderObject.order_open_price >= 250;
  if (isGreaterthan250) {
    const orderIsBuy = orderObject.order_type == "BUY";
    let difference = orderIsBuy
      ? (convertToCurrency(orderObject.order_open_price) % 0.05).toFixed(2)
      : (
        0.05 -
        (convertToCurrency(orderObject.order_open_price) % 0.05)
      ).toFixed(2);

    if (convertToCurrency(difference) != 0.05) {
      if (orderIsBuy) {
        let newPrice = (
          convertToCurrency(orderObject.order_open_price) -
          convertToCurrency(difference)
        ).toFixed(2);
        orderObject.order_open_price = newPrice;
      } else {
        let newPrice = (
          convertToCurrency(orderObject.order_open_price) +
          convertToCurrency(difference)
        ).toFixed(2);
        orderObject.order_open_price = newPrice;
      }
    }
  }
  return orderObject.order_open_price;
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

const createBuyOrderTradeRelation = async (
  buyOrderDetails,
  ladderDetails,
  previousTradeId,
  res
) => {
  try {
    const previousTrade = await dd_trades.findOne({
      where: {
        trade_id: previousTradeId,
      },
      raw: true,
      order: [["trade_id", "DESC"]],
    });

    let orderTradeObject = {
      ot_order_type: "BUY",
      ot_order_status: "OPEN",
      ot_user_id: ladderDetails.lad_user_id,
      ot_position_id: ladderDetails.lad_position_id,
      ot_ladder_id: ladderDetails.lad_id,
      ot_automated: 1,
      ot_trade_id: previousTradeId || null,
      ot_trade_execution_price: null,
      ot_trading_mode: ladderDetails.lad_trading_mode,
      ot_trade_units: previousTrade?.trade_unsettled_trade_units || 0,
      ot_order_units: buyOrderDetails.createOrderList[0].order_units,
      ot_trade_order_units: buyOrderDetails.createOrderList[0].order_units,
      ot_trade_buy_price: buyOrderDetails.createOrderList[0].order_open_price,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: ladderDetails.lad_exchange,
    };

    if (buyOrderDetails && buyOrderDetails?.createOrderList.length > 0) {
      orderTradeObject.ot_order_id =
        buyOrderDetails.createOrderList[0].order_id;
      await createOrderTrades(
        orderTradeObject,
        ladderDetails.lad_trading_mode,
        res
      );
    }
  } catch (error) {
    throw error;
  }
};

const createBuyOrderTradeRelationForZeroHolding = async (
  buyOrderDetails,
  ladder
) => {
  try {
    const orderTradeObject = {
      ot_order_type: "BUY",
      ot_order_status: "OPEN",
      ot_user_id: ladder.lad_user_id,
      ot_position_id: null,
      ot_ladder_id: ladder.lad_id,
      ot_automated: 1,
      ot_trade_execution_price: null,
      ot_trading_mode: buyOrderDetails.createOrderList[0].order_trading_mode,
      ot_trade_units: 0,
      ot_order_units: buyOrderDetails.createOrderList[0].order_units,
      ot_trade_order_units: buyOrderDetails.createOrderList[0].order_units,
      ot_trade_buy_price: buyOrderDetails.order_open_price,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: buyOrderDetails.createOrderList[0].order_exchange,
    };
    if (buyOrderDetails.createOrderList.length != 0) {
      orderTradeObject.ot_order_id = buyOrderDetails.createOrderList[0].order_id;
      await createOrderTrades(orderTradeObject, buyOrderDetails.createOrderList[0].order_trading_mode);
    }
  } catch (error) {
    throw error;
  }
};
const updateBuyOrderTradeRelation = async (
  updateOrderTradeObject,
  orderDetails
) => {
  try {
    const orderTrade = await dd_orders_trades.findOne({
      where: {
        ot_order_status: "OPEN",
        ot_order_id: orderDetails.order_id,
        ot_user_id: orderDetails.order_user_id,
      },
      raw: true
    });

    updateOrderTradeObject.ot_id = orderTrade.ot_id;
    await updateOrderTrades(updateOrderTradeObject);
  } catch (error) {
    throw error;
  }
};

const createSellOrderTradeRelation = async (
  sellOrderDetails,
  ladderDetails,
  previousTradeId,
  res
) => {
  try {
    const previousTrade = await dd_trades.findOne({
      where: {
        trade_id: previousTradeId,
      },
      raw: true,
      order: [["trade_id", "DESC"]],
    });

    console.log("____previousTrade___", previousTrade);

    const sellOrderTradeObject = {
      ot_order_type: "SELL",
      ot_order_status: "OPEN",
      ot_user_id: sellOrderDetails.createOrderList[0].order_user_id,
      ot_position_id: ladderDetails.lad_position_id,
      ot_ladder_id: ladderDetails.lad_id,
      ot_automated: 1,
      ot_trade_id: previousTrade?.trade_id || null,
      ot_trade_execution_price: null,
      ot_trading_mode: ladderDetails.lad_trading_mode,
      ot_order_units: sellOrderDetails.createOrderList[0].order_units,
      ot_trade_order_units: sellOrderDetails.createOrderList[0].order_units,
      ot_trade_units: previousTrade?.trade_unsettled_trade_units || 0,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: ladderDetails.lad_exchange,
      ot_trade_buy_price: previousTrade?.trade_execution_price || null,
    };

    let tradesToSettle = [];
    if (
      ladderDetails.lad_current_quantity >=
      -sellOrderDetails.createOrderList[0].order_units
    ) {
      let remainingQtyToSettle =
        -sellOrderDetails.createOrderList[0].order_units;
      let currentTradeId = ladderDetails.lad_recent_trade_id; //2,1

      while (remainingQtyToSettle > 0 && currentTradeId) {
        // Fetch trade details
        const tradeDetails = await dd_trades.findByPk(currentTradeId, {
          raw: true,
          order: [["createdAt", "DESC"]],
        });

        let availableQtyInTrade = tradeDetails.trade_unsettled_trade_units; //10,10

        if (availableQtyInTrade > 0) {
          let qtyToSettle = Math.min(availableQtyInTrade, remainingQtyToSettle); //10,5

          tradesToSettle.push({
            tradeId: currentTradeId,
            qtySettled: qtyToSettle,
          });

          remainingQtyToSettle -= qtyToSettle; //5
        }
        currentTradeId = tradeDetails.trade_previous_trade_id;
      }

      if (sellOrderDetails) {
        if (sellOrderDetails.createOrderList.length != 0) {
          sellOrderTradeObject.ot_order_id =
            sellOrderDetails.createOrderList[0].order_id;

          for (const trade of tradesToSettle) {
            (sellOrderTradeObject.ot_trade_id = trade.tradeId),
              (sellOrderTradeObject.ot_trade_order_units = trade.qtySettled),
              await createOrderTrades(
                sellOrderTradeObject,
                ladderDetails.lad_trading_mode,
                res
              );
          }
        }
      }
    }
  } catch (error) {
    throw error;
  }
};

const updateSellOrderTradeRelation = async (
  sellOrderDetails,
  ladderDetails
) => {
  try {
    const orderTrade = await dd_orders_trades.findOne({
      attributes: ["ot_id"],
      where: {
        ot_order_status: "OPEN",
        ot_order_id: sellOrderDetails.order_id,
        ot_user_id: sellOrderDetails.order_user_id,
      },
      raw: true
    });

    const sellOrderTradeObject = {
      ot_id: orderTrade.ot_id,
      ot_order_units: sellOrderDetails.order_units,
      ot_trade_order_units: sellOrderDetails.order_units,
    };

    let tradesToSettle = [];
    if (
      ladderDetails.lad_current_quantity >=
      -sellOrderDetails.order_units
    ) {
      let remainingQtyToSettle =
        -sellOrderDetails.order_units;
      let currentTradeId = ladderDetails.lad_recent_trade_id; //2,1

      while (remainingQtyToSettle > 0 && currentTradeId) {
        // Fetch trade details
        const tradeDetails = await dd_trades.findByPk(currentTradeId, {
          raw: true,
          order: [["createdAt", "DESC"]],
        });

        let availableQtyInTrade = tradeDetails.trade_unsettled_trade_units; //10,10

        if (availableQtyInTrade > 0) {
          let qtyToSettle = Math.min(availableQtyInTrade, remainingQtyToSettle); //10,5

          tradesToSettle.push({
            tradeId: currentTradeId,
            qtySettled: qtyToSettle,
          });

          remainingQtyToSettle -= qtyToSettle; //5
        }
        currentTradeId = tradeDetails.trade_previous_trade_id;
      }

      if (sellOrderDetails) {
        for (const trade of tradesToSettle) {
          (sellOrderTradeObject.ot_trade_id = trade.tradeId),
            (sellOrderTradeObject.ot_trade_order_units = trade.qtySettled),
            await updateOrderTrades(sellOrderTradeObject);
        }
      }
    }
  } catch (error) {
    throw error;
  }
};
const createSellOrderTradeRelationForClosePosition = async (
  sellOrderDetails,
  postnId,
  res
) => {
  try {
    const positionDetails = await dd_positions.findByPk(postnId, {
      attributes: ["postn_id", "postn_total_quantity"],
      raw: true,
    });
    const previousTrade = await dd_trades.findOne({
      where: {
        trade_position_id: positionDetails.postn_id,
        trade_status: "UNSETTLED",
        isDeleteTrade: false,
      },
      raw: true,
      order: [["createdAt", "DESC"]],
    });

    const sellOrderTradeObject = {
      ot_order_type: "SELL",
      ot_order_status: "OPEN",
      ot_user_id: sellOrderDetails.createOrderList[0].order_user_id,
      ot_position_id: sellOrderDetails.createOrderList[0].order_position_id,
      ot_ladder_id: null,
      ot_automated: 1,
      ot_trade_execution_price: null,
      ot_trading_mode: sellOrderDetails.createOrderList[0].order_trading_mode,
      ot_order_units: sellOrderDetails.createOrderList[0].order_units,
      ot_trade_order_units: sellOrderDetails.createOrderList[0].order_units,
      ot_trade_units: previousTrade.trade_unsettled_trade_units,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: sellOrderDetails.createOrderList[0].order_exchange,
      ot_trade_buy_price: previousTrade.trade_execution_price,
    };

    let tradesToSettle = [];
    if (
      positionDetails.postn_total_quantity >=
      -sellOrderDetails.createOrderList[0].order_units
    ) {
      let remainingQtyToSettle =
        -sellOrderDetails.createOrderList[0].order_units;
      while (remainingQtyToSettle > 0) {
        const tradeList = await dd_trades.findAll({
          where: {
            trade_position_id: positionDetails.postn_id,
            trade_status: "UNSETTLED",
            isDeleteTrade: false,
          },
          raw: true,
          order: [["createdAt", "DESC"]],
        });

        for (const tradeDetails of tradeList) {
          let availableQtyInTrade = tradeDetails.trade_unsettled_trade_units;

          if (availableQtyInTrade > 0) {
            let qtyToSettle = Math.min(
              availableQtyInTrade,
              remainingQtyToSettle
            ); //10,5

            tradesToSettle.push({
              tradeId: tradeDetails.trade_id,
              qtySettled: qtyToSettle,
            });

            remainingQtyToSettle -= qtyToSettle; //5
          }
        }
      }

      if (sellOrderDetails) {
        if (sellOrderDetails.createOrderList.length != 0) {
          sellOrderTradeObject.ot_order_id =
            sellOrderDetails.createOrderList[0].order_id;

          for (const trade of tradesToSettle) {
            (sellOrderTradeObject.ot_trade_id = trade.tradeId),
              (sellOrderTradeObject.ot_trade_order_units = trade.qtySettled),
              await createOrderTrades(
                sellOrderTradeObject,
                sellOrderDetails.createOrderList[0].order_trading_mode,
                res
              );
          }
        }
      }
    }
  } catch (error) {
    throw error;
  }
};

const cancelPartialOrder = async (orderDetails, anotherPartialOrder) => {
  try {
    const orderType = orderDetails.order_type;
    const totalUnits = convertToUnits(orderDetails.order_units) + convertToUnits(anotherPartialOrder.order_units);
    const user = { broker: "AngelOne", userId: orderDetails.order_user_id };
    const tradingService = await TradingService.create(user);
    anotherPartialOrder.order_units = totalUnits;

    if (orderDetails.order_trading_mode == "REAL") {
      if (orderDetails.broker_gtt_id) {
        await cancelGTTRealOrder(orderDetails);
      } else {
        await cancelRealOrder(orderDetails);
      }

      let modifyResponse = {};
      if (anotherPartialOrder.broker_gtt_id) {
        modifyResponse = await tradingService.modifyGttOrder(anotherPartialOrder);
      } else {
        modifyResponse = await tradingService.modifyOrder(anotherPartialOrder);
      }

      if (modifyResponse?.status == true) {
        await dd_orders.update(
          { order_units: totalUnits },
          { where: { order_id: anotherPartialOrder.order_id } }
        );
      }

    } else {
      await cancelSimulatedOrder(orderDetails.order_id);
      await dd_orders.update(
        { order_units: totalUnits },
        { where: { order_id: anotherPartialOrder.order_id } }
      );
    }


    const updateOrderTradeObject = {
      ot_order_units: totalUnits,
      ot_trade_order_units: totalUnits,
    }

    if (orderType == "BUY") {
      await updateBuyOrderTradeRelation(
        updateOrderTradeObject,
        anotherPartialOrder
      );
    } else {
      const ladderDetails = await dd_ladders_implementation.findByPk(anotherPartialOrder.order_ladder_id);
      await updateSellOrderTradeRelation(
        anotherPartialOrder,
        ladderDetails
      );
    }
  } catch (error) {
    throw error;
  }
}

const updateLadderDetailsForAddCashOrWithdrawCash = async (calculatedAddCashValues, ladderDetails) => {
  const updateObj = {
    lad_cash_allocated: convertToCurrency(calculatedAddCashValues.newCashAllocated),
    lad_initial_buy_quantity: convertToUnits(calculatedAddCashValues.newInitialBuyQuantity),
    lad_default_buy_sell_quantity: convertToUnits(calculatedAddCashValues.newOrderSize),
    lad_target_price: convertToCurrency(calculatedAddCashValues.newTargetPrice),
    lad_num_of_steps_above: calculatedAddCashValues.na,
    lad_num_of_steps_below: calculatedAddCashValues.nb,
    lad_cash_needed: convertToCurrency(calculatedAddCashValues.newCashNeeded),
    lad_initial_buy_price: convertToCurrency(calculatedAddCashValues.newInitialBuyPrice),
    target_price_multiplier: calculatedAddCashValues.k,
  }
  await dd_ladders_implementation.update(updateObj, { where: { lad_id: ladderDetails.lad_id } });
  const newLadderDetails = await dd_ladders_implementation.findByPk(ladderDetails.lad_id, { raw: true });
  return newLadderDetails;
}

const updateLadderDetailsForModifyTarget = async (calculatedModifiedTargetValues, ladderDetails) => {
  const updateObj = {
    lad_initial_buy_quantity: convertToUnits(calculatedModifiedTargetValues.newInitialBuyQuantity),
    lad_default_buy_sell_quantity: convertToUnits(calculatedModifiedTargetValues.newOrderSize),
    lad_target_price: convertToCurrency(calculatedModifiedTargetValues.newTargetPrice),
    lad_num_of_steps_above: convertToCurrency(calculatedModifiedTargetValues.newNumberOfStepsAbove),
    lad_num_of_steps_below: convertToCurrency(calculatedModifiedTargetValues.newNumberOfStepsBelow),
    lad_step_size: convertToCurrency(calculatedModifiedTargetValues.newStepSize),
    lad_cash_needed: convertToCurrency(calculatedModifiedTargetValues.newCashNeeded),
    target_price_multiplier: convertToCurrency(calculatedModifiedTargetValues.k),
  }
  await dd_ladders_implementation.update(updateObj, { where: { lad_id: ladderDetails.lad_id } });
  const newLadderDetails = await dd_ladders_implementation.findByPk(ladderDetails.lad_id, { raw: true });
  return newLadderDetails;
}


module.exports = {
  multipleOfTick,
  executeOrderForSimulation,
  fetchAllOpenOrder,
  updateOrderStatusParameters,
  updateOrderPerformanceParameters,
  createOrder,
  adjustOrderPrice,
  handleInitialOrder,
  fetchAllOpenOrderOfLadder,
  cancelSimulatedOrder,
  fetchAllOpenOrderOfByLadId,
  cancelSimulatedOrderOfLadder,
  updateLadderRecentOrderAndPrevNextParameters,
  handleLimitOrders,
  updateCumulativeExtraCashGenerated,
  updateNumberOfTradesCountOfLadder,
  handleExecutionOfReduceTradeOrder,
  handleExecutionOfReplicateTradeOrder,
  executePartialNoFollowUpOrderForRealTrading,
  executeClosePositionSellOrderForRealTrading,
  executeDeleteLadderSellOrderForRealTrading,
  createRealCashHoldingOrder,
  recreateRealOrdersDueToSubscription,
  modifyRealCashHoldingOrder,
  cancelRealOrder,
  cancelGTTRealOrder,
  fetchOnlyCashHoldingOrder,
  createBuyOrderTradeRelation,
  updateBuyOrderTradeRelation,
  createSellOrderTradeRelation,
  createSellOrderTradeRelationForClosePosition,
  updateSellOrderTradeRelation,
  cancelRealOrdersDueToSubscription,
  checkSellOrderForLadder,
  checkSellOrderForPositionReachedToSimulatedPrice,
  handleExecutionOfModifyTargetOrder,
  cancelPartialOrder,
  executeOrderForFomoBuySellOrder,
  updateBrokerageAndTaxesInOrder,
  createBuyOrderTradeRelationForZeroHolding,
  executePartialInitialBuyOrder
};
