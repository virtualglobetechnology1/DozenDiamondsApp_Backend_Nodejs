const TradingService = require("../../broker/tradingService");
const { orderQueue, getAddCashValue, deleteAddCashValue, getWithdrawCashValue, deleteWithdrawCashValue, getModifyTargetValue } = require("../../checkQueue");
const { FOMO_TIME_IN_MINUTES } = require("../../helpers/constants/queueContant");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { sequelizeInstance } = require("../../util/database");
const { calculateCashNeededForCurrentOrder } = require("../calculations/calculations");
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
      }
    }
    const differenceBetweenOrderPriceAndCurrentPrice =
      convertToCurrency(price) - convertToCurrency(order.order_open_price);


    if (differenceBetweenOrderPriceAndCurrentPrice > 0) {
      const ladderParameters = await dd_ladders_implementation.findOne({
        attributes: ["lad_initial_buy_executed", "lad_step_size", "lad_target_price", "lad_cash_allocated"],
        where: { lad_id: order.order_ladder_id },
        raw: true,
      });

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

        const result = await fomoInitialBuyCashAlgo(
          order.order_id,
          newInitialBuyPrice,
          lad_target_price,
          lad_step_size,
          lad_cash_allocated
        );

        await dd_ladders_implementation.update(
          {
            lad_initial_buy_price: result.newInitialBuyPrice,
            lad_initial_buy_quantity: result.initialBuyQuantity,
            lad_default_buy_sell_quantity: result.orderSize,
            lad_step_size: result.stepSize,
            lad_cash_needed: result.newCashNeeded,
          },
          { where: { lad_id: order.order_ladder_id }, raw: true }
        );

        if (order.order_trading_mode == "REAL") {
          if (order.broker_gtt_id) {
            await cancelGTTRealOrder(order);
          } else {
            await cancelRealOrder(order);
          }
        } else {
          await cancelSimulatedOrder(order.order_id, res);
          // await dd_orders.update(
          //   { order_status: "CANCELED" },
          //   { where: { order_id: order.order_id }, raw: true, transaction }
          // );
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
          order_units: convertToUnits(result.initialBuyQuantity),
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
          const options = { isInitialBuy: true }
          orderDetails = await createRealTradingOrder(buyOrderObject, options);
        } else {
          orderDetails = await createOrder(buyOrderObject, order.order_trading_mode, true);
        }

        let orderTradeObject = {
          ot_order_type: "BUY",
          ot_order_status: "OPEN",
          ot_user_id: order.order_user_id,
          ot_position_id: null,
          ot_ladder_id: order.order_ladder_id,
          ot_automated: 1,
          ot_trade_execution_price: null,
          ot_trading_mode: order.order_trading_mode,
          ot_trade_units: 0,
          ot_order_units: result.initialBuyQuantity,
          ot_trade_order_units: result.initialBuyQuantity,
          ot_trade_buy_price: result.newInitialBuyPrice,
          ot_order_closed_units: 0,
          ot_cash_gain: 0,
          ot_realized_profit: 0,
          ot_exchange: order.order_exchange,
        };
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
    throw error;
  }
};

const fomoInitialBuyCashAlgo = async (
  orderId,
  newInitialBuyPrice,
  targetPrice,
  stepSize,
  cashAllocated
) => {
  try {
    const k = targetPrice / newInitialBuyPrice;

    const initialBuyCash = (cashAllocated * (2 * k - 2)) / (2 * k - 1);
    const initialBuyQuantity = Math.floor(initialBuyCash / newInitialBuyPrice);
    const actualBuyCash = initialBuyQuantity * newInitialBuyPrice;

    let orderSize = Math.floor(
      initialBuyQuantity / ((targetPrice - newInitialBuyPrice) / stepSize)
    );

    if(orderSize <= 0){
      orderSize = 1;
      stepSize = ((targetPrice - newInitialBuyPrice) * orderSize) / initialBuyQuantity;
    }
    const orderDetails = { order_open_price: newInitialBuyPrice }
    const ladderDetails = { lad_step_size: stepSize, lad_default_buy_sell_quantity: orderSize }
    const newCashNeeded = await calculateCashNeededForCurrentOrder(orderDetails, ladderDetails);

    return {
      k,
      initialBuyCash,
      initialBuyQuantity,
      actualBuyCash,
      orderSize,
      newInitialBuyPrice,
      stepSize,
      newCashNeeded
    };
  } catch (error) {
    console.error("Error in fomoInitialBuyCashAlgo:", error.message);
    throw error;
  }
};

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
