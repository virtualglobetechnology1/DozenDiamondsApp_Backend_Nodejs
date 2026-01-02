const TradingService = require("../../broker/tradingService");
const { orderQueue, getAddCashValue, deleteAddCashValue, getWithdrawCashValue, deleteWithdrawCashValue, getModifyTargetValue } = require("../../checkQueue");
const { FOMO_TIME_IN_MINUTES } = require("../../helpers/constants/queueContant");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_orders_trades } = require("../../models/ordersTrades/ordersTradesModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const { sequelizeInstance } = require("../../util/database");
const { create_user_activity } = require("../activity/activityMethods");
const { calculateCashNeededForCurrentOrder, calculateParametersFromOrderTradeList, calculateExecutionPrice, calculateCashGainUsingTrade, calculateTotalExecutedUnitsUsingTrade } = require("../calculations/calculations");
const { cashHoldingOrder } = require("../order/cashNeededholding");
const { executePartialBuyOrder, executePartialSellOrder, updateLadderParametersForFomoModifyTarget } = require("../order/fomoOrderMethods");
const {
  createOrder,
  fetchAllOpenOrder,
  fetchAllOpenOrderOfLadder,
  executeOrderForSimulation,
  cancelGTTRealOrder,
  cancelRealOrder,
  cancelSimulatedOrder,
  modifyRealCashHoldingOrder,
  executePartialInitialBuyOrder,
} = require("../order/orderMethods");
const { createOrderTrades } = require("../orderTrade/orderTradeMethods");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const { getUserSimulatedPrice, getLatestStockPrice } = require("../stock/stockMethods");
const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketService");

const fomoInitialBuyCash = async (order, res) => {
  // const transaction = await sequelizeInstance.transaction();
  console.log("In fomoInitialBuyCash", order);

  try {
    let currentPrice;
    if (order.order_trading_mode == "SIMULATION-PAPER") {
      currentPrice = await getUserSimulatedPrice(order.order_ticker_id, order.order_user_id);
    } else {
      const tickerDetails = { tickerId: order.order_ticker_id, ticker: order.order_stock_name, exchange: order.order_exchange }
      currentPrice = await getLatestStockPrice(tickerDetails);
    }


    if (!currentPrice) {
      throw new Error(
        "❌ Current price not found for the given ticker and exchange."
      );
    }

    let price = null;
    if (order.order_trading_mode === "SIMULATION-PAPER") {
      price = currentPrice;
    }
    else if (order.order_trading_mode === "REALTIME-PAPER") {
      price = currentPrice;
    }
    else if (order.order_trading_mode === "REAL") {
      try {
        const user = { broker: "AngelOne", userId: order.order_user_id }
        const tradingService = await TradingService.create(user);
        const ltp_data = await tradingService.getLatestPrice(order.order_ticker_id);
        price = ltp_data.ltp;
      } catch (error) {
        await orderQueue.add(order, {
          delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
          removeOnComplete: true,
        });
        console.log("error while fetching latest_price from angelOne latest price", error);
        return;
      }
    }
    const differenceBetweenOrderPriceAndCurrentPrice =
      convertToCurrency(price) - convertToCurrency(order.order_open_price);


    if (differenceBetweenOrderPriceAndCurrentPrice > 0) {
      const ladderParameters = await dd_ladders_implementation.findByPk(order.order_ladder_id, { raw: true });

      const isInitialBuyExecuted = ladderParameters?.lad_initial_buy_executed ? false : true;
      if (!isInitialBuyExecuted) {
        // await transaction.commit();
        return;
      }

      if (!ladderParameters) {
        throw new Error(
          "❌ Ladder parameters not found for the given ladder ID."
        );
      }

      const { lad_step_size, lad_target_price, lad_cash_allocated } =
        ladderParameters;

      const stepMultipler = Math.ceil(
        differenceBetweenOrderPriceAndCurrentPrice / lad_step_size
      );

      console.log("stepMultipler", stepMultipler);

      if (stepMultipler > 0) {
        const newInitialBuyPrice =
          convertToCurrency(order.order_open_price) +
          lad_step_size * stepMultipler;
        let result = {}
        try {
          result = await fomoInitialBuyCashAlgo(
            order.order_id,
            newInitialBuyPrice,
            ladderParameters
          );
        } catch (error) {
          throw error;
        }

        if (result.initialOrderExecuted == true) {
          return;
        }

        if (order.order_trading_mode != "REAL") {
          await cancelSimulatedOrder(order.order_id, res);
        }

        let buyOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: order.order_ladder_name,
          order_user_id: order.order_user_id,
          order_position_id: order.order_position_id,
          order_ladder_id: order.order_ladder_id,
          order_automated: 1,
          order_open_price: result.newInitialBuyPrice,
          order_trading_mode: order.order_trading_mode,
          order_units: convertToUnits(result.buyQuantity),
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: order.order_exchange,
          order_ticker_id: order.order_ticker_id,
          order_stock_name: order.order_stock_name,
          previous_ladder_order_id: order.order_id,
          cumulative_executed_orders: order.cumulative_executed_orders,
          order_settled_trade_units: order.order_settled_trade_units,
          order_unsettled_trade_units: order.order_unsettled_trade_units,
          order_lad_unsold_stocks_cash_gain: order.order_lad_unsold_stocks_cash_gain,
        };
        let orderDetails = []
        const ladderDetails = await dd_ladders_implementation.findByPk(order.order_ladder_id, { raw: true });
        if (order.order_trading_mode == "REAL") {
          const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
            cashHoldingOrder(
              convertToCurrency(ladderDetails.lad_cash_needed),
              convertToCurrency(ladderDetails.lad_initial_buy_price)
            );
          const buyHoldingOrderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: ladderDetails.lad_name,
            order_user_id: order.order_user_id,
            order_position_id: order.order_position_id,
            order_ladder_id: order.order_ladder_id,
            order_automated: 1,
            order_open_price: actualLowerBuyOrderPrice,
            order_trading_mode: order.order_trading_mode,
            order_units: unitsToBuyAtLowerPrice,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: order.order_exchange,
            order_ticker_id: order.order_ticker_id,
            order_stock_name: order.order_stock_name,
            previous_ladder_order_id: null,
            order_follow_up: "Cash_holding_order",
            cumulative_executed_orders: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
          };

          await modifyRealCashHoldingOrder(buyHoldingOrderObject);
          const options = { isInitialBuy: result.isPartiallyExecuted ? false : true }
          if (result.isPartiallyExecuted) {
            buyOrderObject.order_position_id = ladderDetails.lad_position_id || null;
          }
          orderDetails = await createRealTradingOrder(buyOrderObject, options);
        } else {
          orderDetails = await createOrder(buyOrderObject, order.order_trading_mode, true);
        }
        let orderTradeObject = {}
        if (result.isPartiallyExecuted) {
          const previousTrade = await dd_trades.findOne({
            where: {
              trade_user_id: order.order_user_id,
              trade_ladder_id: order.order_ladder_id,
              trade_status: "UNSETTLED",
              trade_type: "BUY",
            },
            raw: true,
            order: [["trade_id", "DESC"]], // Order by trade_id in descending order to get the latest one
          });
          let previousTradeId = null;
          if (previousTrade) {
            previousTradeId = previousTrade.trade_id;
          }

          orderTradeObject = {
            ot_order_type: "BUY",
            ot_order_status: "OPEN",
            ot_user_id: order.order_user_id,
            ot_position_id: ladderDetails?.lad_position_id || null,
            ot_ladder_id: order.order_ladder_id,
            ot_automated: 1,
            ot_trade_id: previousTradeId,
            ot_trade_execution_price: null,
            ot_trading_mode: order.order_trading_mode,
            ot_order_units: result.buyQuantity,
            ot_trade_order_units: result.buyQuantity,
            ot_trade_units: previousTrade?.trade_unsettled_trade_units || 0,
            ot_trade_buy_price: previousTrade?.trade_execution_price || result.newInitialBuyPrice,
            ot_order_closed_units: 0,
            ot_cash_gain: 0,
            ot_realized_profit: 0,
            ot_exchange: order.order_exchange,
          };
        } else {
          orderTradeObject = {
            ot_order_type: "BUY",
            ot_order_status: "OPEN",
            ot_user_id: order.order_user_id,
            ot_position_id: null,
            ot_ladder_id: order.order_ladder_id,
            ot_automated: 1,
            ot_trade_execution_price: null,
            ot_trading_mode: order.order_trading_mode,
            ot_trade_units: 0,
            ot_order_units: result.buyQuantity,
            ot_trade_order_units: result.buyQuantity,
            ot_trade_buy_price: result.newInitialBuyPrice,
            ot_order_closed_units: 0,
            ot_cash_gain: 0,
            ot_realized_profit: 0,
            ot_exchange: order.order_exchange,
          };
        }


        if (orderDetails.createOrderList.length != 0) {
          orderTradeObject.ot_order_id = orderDetails.createOrderList[0].order_id;
          await createOrderTrades(orderTradeObject, order.order_trading_mode, res);
        }
        // await transaction.commit();

        if (ladderDetails.lad_status == "ACTIVE") {
          const initialBuy = isInitialBuyExecuted;
          if (orderDetails && orderDetails?.createOrderList.length > 0) {
            const openOrderList = [orderDetails.createOrderList[0]];
            if (order.order_trading_mode == "SIMULATION-PAPER") {
              await executeOrderForSimulation(
                openOrderList,
                initialBuy,
                res,
                order.order_user_id,
                order.order_trading_mode
              );
            }
          }
        }
      }
      else {
        const ladderDetails = await dd_ladders_implementation.findByPk(order.order_ladder_id, { attributes: ["lad_status"], raw: true });
        if (order.order_trading_mode == "SIMULATION-PAPER") {
          if (ladderDetails.lad_status == "ACTIVE") {
            const initialBuy = isInitialBuyExecuted;
            const openOrderList = [order];
            await executeOrderForSimulation(
              openOrderList,
              initialBuy,
              res,
              order.order_user_id,
              order.order_trading_mode
            );
          }
        }

        await orderQueue.add(order, {
          delay: 1000 * 60 * FOMO_TIME_IN_MINUTES, // 5 min
          removeOnComplete: true,
        });
      }
    }
    else {
      const ladderDetails = await dd_ladders_implementation.findByPk(order.order_ladder_id, { attributes: ["lad_status"], raw: true });
      if (order.order_trading_mode == "SIMULATION-PAPER") {
        if (ladderDetails.lad_status == "ACTIVE") {
          const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
          const initialBuy = isInitialBuyExecuted;
          const openOrderList = [order];
          await executeOrderForSimulation(
            openOrderList,
            initialBuy,
            res,
            order.order_user_id,
            order.order_trading_mode
          );
        }
      }
      await orderQueue.add(order, {
        delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
        removeOnComplete: true,
      });
    }
  } catch (error) {
    // await transaction.rollback();
    await orderQueue.add(order, {
      delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
      removeOnComplete: true,
    });
    throw error;
  }
};

const fomoInitialBuyCashAlgo = async (
  orderId,
  newInitialBuyPrice,
  ladderParameters
) => {
  try {
    let isPartiallyExecuted = false;

    const C = convertToCurrency(ladderParameters.lad_cash_assigned);
    const P1 = convertToCurrency(ladderParameters.lad_initial_buy_price);
    const P2 = convertToCurrency(newInitialBuyPrice);
    const T = convertToCurrency(ladderParameters.lad_target_price);
    const S = convertToCurrency(ladderParameters.lad_step_size);

    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });
    if (orderDetails.order_status == "CLOSED") {
      return {
        initialOrderExecuted: true
      }
    }

    const user = { userId: orderDetails.order_user_id };

    if (orderDetails.order_trading_mode == "REAL") {
      try {
        const traTradingService = await TradingService.create(user);
        const brokerOrderDetails = await traTradingService.getOrderDetails(orderDetails);

        if (brokerOrderDetails?.status == "open" || brokerOrderDetails?.orderstatus == "open") {
          try {
            await cancelRealOrder(orderDetails);
          } catch (error) {
            await create_user_activity(
              `Error occurred while cancelling fomo order: ${orderDetails.order_user_id}`,
              orderDetails.order_user_id,
              null,
              { error: error.message },
              "Logging Bugs",
              4,
              null
            );
          }
        }
        else {
          if (brokerOrderDetails?.status == "complete" || brokerOrderDetails?.orderstatus == "complete") {
            return {
              initialOrderExecuted: true
            }
          }
        }

        const cancelOrderDetails = await traTradingService.getOrderDetails(orderDetails);
        if (cancelOrderDetails?.status == "cancelled" || cancelOrderDetails?.orderstatus == "cancelled") {
          if (convertToUnits(cancelOrderDetails.filledshares) == 0) {
            isPartiallyExecuted = false;
          } else {
            isPartiallyExecuted = true;
          }
        }
        else {
          if (cancelOrderDetails?.status == "complete" || cancelOrderDetails?.orderstatus == "complete") {
            return {
              initialOrderExecuted: true
            }
          }
        }

      } catch (error) {
        await create_user_activity(
          `Error occurred while cancelling fomo order: ${orderDetails.order_user_id}`,
          orderDetails.order_user_id,
          null,
          { error: error.message },
          "Logging Bugs",
          4,
          null
        );
        throw error;
      }
    }

    const updateLadderData = {}
    const returnObject = {}
    if (!isPartiallyExecuted) {
      const X = Math.floor((C / P2) * ((2 * T - 2 * P2) / (2 * T - P2)));
      const R = (C / P2) * (2 / (2 * T - P2));
      const D = Math.floor(R * S);
      const i = X;
      const P01 = P2;
      const nb = P01 / S;
      const na = (T - P01) / S;
      const k = T / P01;

      updateLadderData.lad_initial_buy_quantity = i;
      updateLadderData.lad_initial_buy_price = P01;
      updateLadderData.lad_default_buy_sell_quantity = D;
      updateLadderData.target_price_multiplier = k;
      updateLadderData.lad_num_of_steps_above = na;
      updateLadderData.lad_num_of_steps_below = nb;

      await dd_ladders_implementation.update(updateLadderData, { where: { lad_id: orderDetails.order_ladder_id } });

      returnObject.buyQuantity = i;
      returnObject.newInitialBuyPrice = P01;
      returnObject.isPartiallyExecuted = isPartiallyExecuted;
      returnObject.initialOrderExecuted = false;

    } else {
      const traTradingService = await TradingService.create(user);
      const tradeBook = await traTradingService.getTradeBook(orderDetails.order_id);
      let orderTradeList = [];
      if (Array.isArray(tradeBook?.data)) {
        orderTradeList = getOrderTradeByOrderId(tradeBook?.data, orderDetails.broker_order_id);
      }
      const cashGain = calculateParametersFromOrderTradeList(orderTradeList, calculateCashGainUsingTrade);
      const closedUnits = calculateParametersFromOrderTradeList(orderTradeList, calculateTotalExecutedUnitsUsingTrade);
      const closedPrice = calculateExecutionPrice(cashGain, closedUnits);

      const updateOrderData = {}
      updateOrderData.order_cash_gain = cashGain;
      updateOrderData.order_execution_price = closedPrice;
      updateOrderData.order_closed_units = closedUnits;

      await dd_orders.update(updateOrderData, { where: { order_id: orderDetails.order_id } });

      const brokerOrderDetails = {
        executedPrice: closedPrice,
        cashGain: cashGain,
        executedUnits: closedUnits,
        brokerage: 0,
        otherCharges: 0,
      }
       
      // write function to handle partial initial order execution
      await executePartialInitialBuyOrder(orderDetails, ladderParameters, brokerOrderDetails);

      const x1 = convertToUnits(closedUnits);
      const a = (x1 * (P1 - P2)) - (2 * C);
      const b = (x1 * (P2 - P1) * 2 * T) + (2 * C * (T + P2));
      const c = - 2 * T * C * P2;
      const b_square = b * b;
      const b_square_minus_4_ac = b_square - (4 * a * c);
      const root_of_b_square_minus_4_ac = Math.sqrt(b_square_minus_4_ac);
      const P = (-b + root_of_b_square_minus_4_ac) / (2 * a);
      const x2 = Math.floor(x1 * (P - P1) / (P2 - P));
      let R = (x1 + x2) / (T - P);
      const D = Math.floor(R * S);
      R = D / S;
      const _x2 = Math.floor(x2 - R * (P2 - P));
      const i = x1 + x2;
      const P01 = P;
      const nb = P2 / S;
      const na = (T - P2) / S;
      const k = T / P01;

      updateLadderData.lad_initial_buy_quantity = i;
      updateLadderData.lad_initial_buy_price = P01;
      updateLadderData.lad_default_buy_sell_quantity = D;
      updateLadderData.target_price_multiplier = k;
      updateLadderData.lad_num_of_steps_above = na;
      updateLadderData.lad_num_of_steps_below = nb;
      await dd_ladders_implementation.update(updateLadderData, { where: { lad_id: orderDetails.order_ladder_id } });

      returnObject.buyQuantity = _x2;
      returnObject.newInitialBuyPrice = P2;
      returnObject.isPartiallyExecuted = isPartiallyExecuted;
      returnObject.initialOrderExecuted = false;
    }

    return returnObject;
  } catch (error) {
    console.error("Error in fomoInitialBuyCashAlgo:", error.message);
    throw error;
  }
};

const getOrderTradeByOrderId = (tradeBookData, orderId) => {
  const orderTradeList = [];
  for (const trade of tradeBookData) {
    if (trade.orderid == orderId) {
      orderTradeList.push(trade);
    }
  }
  return orderTradeList;
}



const fomoAddCashOrWithdrawCash = async (order) => {
  try {

    let currentPrice;
    if (order.order_trading_mode == "SIMULATION-PAPER") {
      currentPrice = await getUserSimulatedPrice(order.order_ticker_id, order.order_user_id);
    } else {
      const tickerDetails = { tickerId: order.order_ticker_id, ticker: order.order_stock_name, exchange: order.order_exchange }
      currentPrice = await getLatestStockPrice(tickerDetails);
    }

    if (!currentPrice) {
      throw new Error(
        "❌ Current price not found for the given ticker and exchange."
      );
    }

    let price = null;
    if (order.order_trading_mode === "SIMULATION-PAPER") {
      price = currentPrice;
    }
    else if (order.order_trading_mode === "REALTIME-PAPER") {
      price = currentPrice;
    }
    else if (order.order_trading_mode === "REAL") {
      try {
        const user = { broker: "AngelOne", userId: order.order_user_id }
        const tradingService = await TradingService.create(user);
        const ltp_data = await tradingService.getLatestPrice(order.order_ticker_id);
        price = ltp_data.ltp;
      } catch (error) {
        await orderQueue.add(order, {
          delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
          removeOnComplete: true,
        });
        console.log("error while fetching latest_price from angelOne latest price", error);
      }
    }

    if (order.order_follow_up == "ADD_CASH") {
      const differenceBetweenOrderPriceAndCurrentPrice =
        convertToCurrency(price) - convertToCurrency(order.order_open_price);

      if (differenceBetweenOrderPriceAndCurrentPrice > 0) {
        const ladderParameters = await dd_ladders_implementation.findOne({
          attributes: ["lad_id", "lad_initial_buy_executed", "lad_step_size", "lad_target_price", "lad_cash_allocated"],
          where: { lad_id: order.order_ladder_id },
          raw: true,
        });
        const { lad_step_size } = ladderParameters;

        const stepMultipler = Math.ceil(
          differenceBetweenOrderPriceAndCurrentPrice / lad_step_size
        );

        if (stepMultipler > 0) {
          const newInitialBuyPrice = convertToCurrency(order.order_open_price) + lad_step_size * stepMultipler;
          const addCashKey = `addCash-${order.order_ladder_id}`;
          const value = await getAddCashValue(addCashKey);
          await deleteAddCashValue(addCashKey);

          await executePartialBuyOrder(
            convertToCurrency(value.cashAdded),
            ladderParameters.lad_id,
            order.order_user_id,
            convertToCurrency(newInitialBuyPrice),
          );
        }
        else {
          await orderQueue.add(order, {
            delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
            removeOnComplete: true,
          });
        }
      }
      else {
        await orderQueue.add(order, {
          delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
          removeOnComplete: true,
        });
      }
    } else if (order.order_follow_up == "WITHDRAW_CASH") {
      const differenceBetweenOrderPriceAndCurrentPrice =
        convertToCurrency(order.order_open_price) - convertToCurrency(price);
      console.log("differenceBetweenOrderPriceAndCurrentPrice", differenceBetweenOrderPriceAndCurrentPrice);

      if (differenceBetweenOrderPriceAndCurrentPrice > 0) {
        const ladderParameters = await dd_ladders_implementation.findOne({
          attributes: ["lad_id", "lad_initial_buy_executed", "lad_step_size", "lad_target_price", "lad_cash_allocated"],
          where: { lad_id: order.order_ladder_id },
          raw: true,
        });
        const { lad_step_size } = ladderParameters;

        const stepMultipler = Math.ceil(
          differenceBetweenOrderPriceAndCurrentPrice / lad_step_size
        );

        if (stepMultipler > 0) {
          const newInitialBuyPrice = convertToCurrency(order.order_open_price) - lad_step_size * stepMultipler;
          console.log("newInitialBuyPrice", newInitialBuyPrice);

          const withdrawCashKey = `withdrawCash-${order.order_ladder_id}`;
          const value = await getWithdrawCashValue(withdrawCashKey);
          console.log("value", value.cashWithdraw);

          await deleteWithdrawCashValue(withdrawCashKey);

          await executePartialSellOrder(
            convertToCurrency(value.cashWithdraw),
            ladderParameters.lad_id,
            order.order_user_id,
            convertToCurrency(newInitialBuyPrice),
          );
        }
        else {
          await orderQueue.add(order, {
            delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
            removeOnComplete: true,
          });
        }
      }
      else {
        await orderQueue.add(order, {
          delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
          removeOnComplete: true,
        });
      }
    }

  } catch (error) {
    throw error;
  }
};

const fomoModifyTarget = async (order) => {
  try {
    let currentPrice;
    if (order.order_trading_mode == "SIMULATION-PAPER") {
      currentPrice = await getUserSimulatedPrice(order.order_ticker_id, order.order_user_id);
    } else {
      const tickerDetails = { tickerId: order.order_ticker_id, ticker: order.order_stock_name, exchange: order.order_exchange }
      currentPrice = await getLatestStockPrice(tickerDetails);
    }

    if (!currentPrice) {
      throw new Error(
        "❌ Current price not found for the given ticker and exchange."
      );
    }

    let price = null;
    if (order.order_trading_mode === "SIMULATION-PAPER") {
      price = currentPrice;
    }
    else if (order.order_trading_mode === "REALTIME-PAPER") {
      price = currentPrice;
    }
    else if (order.order_trading_mode === "REAL") {
      try {
        const user = { broker: "AngelOne", userId: order.order_user_id }
        const tradingService = await TradingService.create(user);
        const ltp_data = await tradingService.getLatestPrice(order.order_ticker_id);
        price = ltp_data.ltp;
      } catch (error) {
        await orderQueue.add(order, {
          delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
          removeOnComplete: true,
        });
        console.log("error while fetching latest_price from angelOne latest price", error);
      }
    }

    if (order.order_follow_up == "MODIFY_TARGET" && order.order_type == "BUY") {
      const differenceBetweenOrderPriceAndCurrentPrice =
        convertToCurrency(price) - convertToCurrency(order.order_open_price);

      if (differenceBetweenOrderPriceAndCurrentPrice > 0) {
        const ladderParameters = await dd_ladders_implementation.findOne({
          attributes: ["lad_id", "lad_initial_buy_executed", "lad_step_size", "lad_target_price", "lad_cash_allocated"],
          where: { lad_id: order.order_ladder_id },
          raw: true,
        });
        const { lad_step_size } = ladderParameters;

        const stepMultipler = Math.ceil(
          differenceBetweenOrderPriceAndCurrentPrice / lad_step_size
        );

        if (stepMultipler > 0) {
          const newInitialBuyPrice = convertToCurrency(order.order_open_price) + lad_step_size * stepMultipler;
          const modifyTargetKey = `modifyTarget-${ladderParameters.lad_id}`;
          const value = await getModifyTargetValue(modifyTargetKey);

          await updateLadderParametersForFomoModifyTarget(
            ladderParameters.lad_id,
            convertToCurrency(value.modifyTargetPrice),
            convertToCurrency(newInitialBuyPrice),
          );
        }
        else {
          await orderQueue.add(order, {
            delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
            removeOnComplete: true,
          });
        }
      }
      else {
        await orderQueue.add(order, {
          delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
          removeOnComplete: true,
        });
      }
    } else if (order.order_follow_up == "MODIFY_TARGET" && order.order_type == "SELL") {
      const differenceBetweenOrderPriceAndCurrentPrice =
        convertToCurrency(order.order_open_price) - convertToCurrency(price);
      console.log("differenceBetweenOrderPriceAndCurrentPrice", differenceBetweenOrderPriceAndCurrentPrice);

      if (differenceBetweenOrderPriceAndCurrentPrice > 0) {
        const ladderParameters = await dd_ladders_implementation.findOne({
          attributes: ["lad_id", "lad_initial_buy_executed", "lad_step_size", "lad_target_price", "lad_cash_allocated"],
          where: { lad_id: order.order_ladder_id },
          raw: true,
        });
        const { lad_step_size } = ladderParameters;

        const stepMultipler = Math.ceil(
          differenceBetweenOrderPriceAndCurrentPrice / lad_step_size
        );

        if (stepMultipler > 0) {
          const newInitialBuyPrice = convertToCurrency(order.order_open_price) - lad_step_size * stepMultipler;
          const modifyTargetKey = `modifyTarget-${ladderParameters.lad_id}`;
          const value = await getModifyTargetValue(modifyTargetKey);

          await updateLadderParametersForFomoModifyTarget(
            ladderParameters.lad_id,
            convertToCurrency(value.modifyTargetPrice),
            convertToCurrency(newInitialBuyPrice),
          );
        }
        else {
          await orderQueue.add(order, {
            delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
            removeOnComplete: true,
          });
        }
      }
      else {
        await orderQueue.add(order, {
          delay: 1000 * 60 * FOMO_TIME_IN_MINUTES,
          removeOnComplete: true,
        });
      }
    }

  } catch (error) {
    throw error;
  }
};

module.exports = { fomoInitialBuyCash, fomoAddCashOrWithdrawCash, fomoModifyTarget };
