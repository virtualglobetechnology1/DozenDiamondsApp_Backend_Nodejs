const { dd_orders } = require("../../models/order/orderModel");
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
} = require("../errorhandler/responseHandler");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion.js");
const {
  createOrUpdatePosition,
  getPositionValueRequiredParameterList,
} = require("../position/positionMethods");
const { updateCountFieldsInAccountTbl } = require("../account/accountMethods");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const {
  calculateCashGain,
  calculateExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateCashNeededForPreviousOrder,
  calculateCashNeededForCurrentOrder,
} = require("../calculations/calculations");
const { checkWithPricesDummy } = require("../dummy/checkWithPricesDummy");

const dotenv = require("dotenv");
dotenv.config();
const Queue = require("bull");

const { orderQueue } = require("../../checkQueue.js");

const {
  updateLadderStatusParameters,
  updateLadderRelationParameters,
  updateLadderPerformanceParameters,
  updateLadderCalculatedParameters,
} = require("../ladder/ladderUpdateMethods");

const {
  s,
  updateAccountPerformanceParameters,
  updateAccountCalculatedValuesParameters,
} = require("../account/accountUpdateMethods.js");
const {
  updateOrdersTradePerformanceParameters,
  updateOrdersTradeRelationParameters,
  createOrderTrades,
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
const { updateOrderRelationParameters } = require("./orderUpdateMethods.js");
const { cancelRealOrder } = require("../brokerApis/angelOneApis/angelOneMethods.js");
// const { createRealTradingOrder } = require("../websocket/brokerWebSocketController.js");
const { sequelizeInstance } = require("../../util/database.js");

const createOrder = async (orderObject, tradingMode, isInitialBuy = false) => {
  const transaction = await sequelizeInstance.transaction();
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

      const orderDetails = await dd_orders.create(orderObject);

      console.log(orderDetails, "here is the orderDetails");
      createOrderList.push(orderDetails.dataValues);
      orderObject.order_id = orderDetails.dataValues.order_id;
      if (isInitialBuy) {
        console.log("Adding order to queue for processing...", orderQueue);
        await orderQueue.add(orderObject, { delay: 20000 });
      }
      // Commit the transaction if we created it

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

    // Commit transaction if no duplicate was found
  } catch (error) {
    console.log(error);

    // Rollback the transaction if we created it

    return { status: false, message: "Error", error };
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
  res,
  createRealTradingOrder
) => {
  try {
    const tradeDetails = await dd_trades.findByPk(tradeId, { raw: true });
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });

    console.log("tradeDetails", tradeDetails);
    console.log(
      "tradeDetails_trade_unsettled_trade_units",
      tradeDetails.trade_unsettled_trade_units
    );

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
    };
    console.log("here the sell order is being created");
    console.log("sellOrderObject in handleLimitOrders", sellOrderObject);
    let sellOrderDetails = null;
    if (orderDetails.order_trading_mode == "REAL") {
      sellOrderDetails = await createRealTradingOrder(
        sellOrderObject,
      );
    } else {
      sellOrderDetails = await createOrder(
        sellOrderObject,
        orderDetails.order_trading_mode,
        res
      );
    }

    console.log("sellOrderDetails--------------------------", sellOrderDetails);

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
    console.log("your result is ", sellOrderDetails);
    if (sellOrderDetails) {
      if (sellOrderDetails.createOrderList.length != 0) {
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
    };
    console.log("here the buy order is being created");
    console.log("buyOrderObject in handleLimitOrders", buyOrderObject);
    let buyorderDetails = null;
    if (orderDetails.order_trading_mode == "REAL") {
      buyorderDetails = await createRealTradingOrder(
        buyOrderObject,
      );
    } else {
      buyorderDetails = await createOrder(
        buyOrderObject,
        orderDetails.order_trading_mode,
        res
      );
    }

    console.log("buyorderDetails--------------------------", buyorderDetails);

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
      if (buyorderDetails.createOrderList != 0) {
        buyOrderTradeObject.ot_order_id =
          buyorderDetails.createOrderList[0].order_id;

        await createOrderTrades(
          buyOrderTradeObject,
          orderDetails.order_trading_mode,
          res
        );
      }
      if (
        sellOrderDetails.createOrderList != 0 &&
        buyorderDetails.createOrderList != 0
      ) {
        let type = `Open Order`;
        let jsonData = {};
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
        jsonData.sell_entry = convertToCurrency(limitOrderSellPrice);
        jsonData.sellQuantity = -convertToUnits(limitOrderSellQty);
        jsonData.buy_entry = convertToCurrency(limitOrderBuyPrice);
        jsonData.buyQuantity = convertToUnits(limitOrderBuyQty);

        await create_user_activity(
          `${orderDetails.order_stock_name} one buy / one sell orders created. ${buyorderDetails.createOrderList[0].order_id} and ${sellOrderDetails.createOrderList[0].order_id}`,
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
          order_open_price: sellOrderObject.order_open_price,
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
          order_open_price: buyOrderObject.order_open_price,
          order_type: buyOrderObject.order_type,
          order_ticker_id: buyOrderObject.order_ticker_id,
          order_user_id: buyOrderObject.order_user_id,
          order_ladder_id: buyOrderObject.order_ladder_id,
          order_id: buyorderDetails.createOrderList[0].order_id,
          order_trading_mode:
            buyorderDetails.createOrderList[0].order_trading_mode,
          previous_ladder_order_id: orderId,
          order_stock_name: buyorderDetails.createOrderList[0].order_stock_name,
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
  res
) => {
  try {
    console.log(
      "orderId orderStatus orderClosedUnits orderCashGain orderExecutionPrice",
      orderId,
      orderStatus,
      orderClosedUnits,
      orderCashGain,
      orderExecutionPrice
    );
    const updateData = {};

    if (orderStatus !== null && orderStatus !== undefined) {
      updateData.order_status = orderStatus;
    }
    if (orderClosedUnits !== null && orderClosedUnits !== undefined) {
      updateData.order_closed_units = orderClosedUnits;
    }
    if (orderCashGain !== null && orderCashGain !== undefined) {
      updateData.order_cash_gain = orderCashGain;
    }
    if (orderExecutionPrice !== null && orderExecutionPrice !== undefined) {
      updateData.order_execution_price = orderExecutionPrice;
    }

    const isOrderStatusParameters = await dd_orders.update(updateData, {
      where: { order_id: orderId },
    });

    console.log("isOrderStatusParameters==", isOrderStatusParameters);
  } catch (error) {
    console.log("error", error);
    throw error;
    // return errorResponse(res, 500);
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
      3,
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
  let checkSellOrderForLadderExecuted = false;
  try {
    const ladders = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode,
      },
      raw: true,
    });
    for (const ladder of ladders) {
      const tradingMode = ladder.lad_trading_mode;
      const ladderId = ladder.lad_id;
      const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
        raw: true,
      });

      const sellOrder = await dd_orders.findOne({
        where: {
          order_user_id: userId,
          order_ladder_id: ladderId,
          order_type: "OPEN",
          order_type: "SELL",
          order_follow_up: "NO_FOLLOW_UP",
        },
        raw: true,
      });

      console.log(ladder.lad_ticker_id);

      const stockData = await dd_user_stock.findOne({
        attributes: ["us_simulated_price"],
        where: {
          user_id: userId,
          us_ticker_id: ladder.lad_ticker_id,
          isDeleteUserStock: false,
        },
        raw: true,
      });

      const ltpStockPrice = await dd_stock.findOne({
        where: {
          ticker_id: ladder.lad_ticker_id,
        },
        attributes: ["ticker_price"],
        raw: true,
      });

      let simulatedPriceData;

      // Determine which price to use based on the trading mode
      if (tradingMode === "REALTIME-PAPER" || tradingMode === "REAL") {
        simulatedPriceData = ltpStockPrice.ticker_price; // Use the broker-provided price
      } else if (tradingMode === "SIMULATION-PAPER") {
        console.log("stockData_____", stockData);
        simulatedPriceData = stockData.us_simulated_price; // Use the simulated price
      }

      console.log("simulatedPriceData", simulatedPriceData);

      const simulatedPrice = simulatedPriceData
        ? convertToCurrency(simulatedPriceData.ss_simulated_price)
        : null;

      if (sellOrder) {
        if (simulatedPrice < convertToCurrency(sellOrder.order_open_price)) {
          continue;
        } else {
          checkSellOrderForLadderExecuted = true;
          await cancelSimulatedOrderOfLadder(ladderId, tradingMode, res);

          await addLadderCashNeededInAccountUnallocatedCash(
            ladderDetails.lad_cash_needed,
            userId,
            tradingMode,
            res
          );

          let sellOrderDetails = {
            order_id: sellOrder.order_id,
            order_type: "SELL",
            order_status: "OPEN",
            order_ladder_name: sellOrder.order_ladder_name,
            order_user_id: userId,
            order_position_id: sellOrder.order_position_id,
            order_ladder_id: sellOrder.order_ladder_id,
            order_automated: 1,
            order_open_price: simulatedPrice,
            order_trading_mode: sellOrder.order_trading_mode,
            order_units: -ladderDetails.lad_current_quantity,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: sellOrder.order_exchange,
            order_ticker_id: sellOrder.order_ticker_id,
            order_stock_name: sellOrder.order_stock_name,
          };

          const order = {
            units: sellOrder.order_units,
            price: null,
            productType: "MARKET",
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

            const findUnsettledTrades = await dd_trades.findAll({
              where: {
                trade_ladder_id: ladderId,
                trade_status: "UNSETTLED",
              },
              raw: true,
            });

            let profit = 0;

            findUnsettledTrades.forEach((trade) => {
              profit +=
                trade.trade_total_units *
                (convertToCurrency(brokerOrderDetails.executedPrice) -
                  convertToCurrency(trade.trade_execution_price));
            });

            jsonData.ticketNumber = order.id;
            jsonData.sellQuantity = brokerOrderDetails.executedUnits;
            jsonData.profit = convertToCurrency(profit.toFixed(2));
            await create_user_activity(
              `${sellOrderDetails.order_stock_name} Sell Order Executed.`,
              order.userId,
              sellOrderDetails.order_ladder_id,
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
            const extraCashGenerated = await calculateExtraCashGenerated(
              cashGain,
              sellOrderDetails.order_id,
              sellOrderDetails.order_ladder_id,
              res
            );

            const { totalRealizedProfit, totalUnsoldStockCashGain } =
              await calculateRealizedProfitAndUnsoldStocksCashGain(
                brokerOrderDetails.executedUnits,
                brokerOrderDetails.executedPrice,
                sellOrderDetails.order_ladder_id,
                extraCashGenerated,
                res
              );

            await updateOrderStatusParameters(
              sellOrderDetails.order_id,
              "CLOSED",
              brokerOrderDetails.executedUnits,
              cashGain,
              brokerOrderDetails.executedPrice,
              res
            );
            await updateNumberOfTradesCountOfLadder(
              sellOrderDetails.order_ladder_id
            );
            await updateLadderRecentOrderAndPrevNextParameters(
              sellOrderDetails.order_ladder_id,
              sellOrderDetails.order_id
            );

            await addLadderCashNeededInAccountUnallocatedCash(
              cashGain,
              userId,
              tradingMode,
              res
            );

            const unsettledTrades = await dd_trades.findAll({
              where: {
                trade_ladder_id: ladderId,
                trade_status: "UNSETTLED",
              },
              raw: true,
            });

            await updateCumulativeExtraCashGenerated(
              sellOrderDetails.order_ladder_id,
              sellOrderDetails.order_id,
              userId,
              res
            );
            console.log("unsettledTrades=========", unsettledTrades);
            console.log(
              "unsettledTrades length=========",
              unsettledTrades.length
            );
            if (unsettledTrades.length > 0) {
              let totalUnsettledUnits = 0;
              await Promise.all(
                unsettledTrades.map(async (trade) => {
                  totalUnsettledUnits += trade.trade_unsettled_trade_units;

                  trade.trade_status = "SETTLED";
                  trade.trade_unsettled_trade_units = 0;

                  await dd_trades.update(
                    { trade_status: "SETTLED", trade_unsettled_trade_units: 0 },
                    {
                      where: {
                        trade_ladder_id: ladderId,
                        trade_status: "UNSETTLED",
                      },
                      raw: true,
                    }
                  );
                })
              );

              const position = await dd_positions.findOne({
                where: {
                  postn_user_id: userId,
                  postn_ticker_id: unsettledTrades[0].trade_ticker_id,
                  postn_position_status: "OPEN",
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

            await dd_ladders_implementation.update(
              { lad_status: "INACTIVE", lad_deleted: 1 },
              { where: { lad_id: ladderId } }
            );
          }
        }
      } else {
        continue;
      }
    }
  } catch (error) {
    console.log("error", error);
    errorResponse(res, 500);
  }
  return checkSellOrderForLadderExecuted;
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
    const tradingMode = ladderDetails.lad_trading_mode;
    const ladderId = ladderDetails.lad_id;

    const ltpStockPrice = await dd_stock.findOne({
      where: {
        ticker_id: ladderDetails.lad_ticker_id,
      },
      attributes: ["ticker_price"],
      raw: true,
    });

    const open_price = convertToCurrency(ltpStockPrice.ticker_price);

    const orderList = await dd_orders.findAll({
      where: {
        order_status: "OPEN",
        order_ladder_id: ladderId,
        isDeletedOrders: false,
      },
      raw: true,
    });

    if (orderList.length > 0) {
      if (tradingMode == "REAL") {
        await Promise.all(orderList.map(async (orderToCancel) => {
          await cancelRealOrder(orderObject.order_user_id, orderToCancel);
        }));
      } else {
        await cancelSimulatedOrderOfLadder(ladderId, tradingMode, res);
      }
    }

    await addLadderCashNeededInAccountUnallocatedCash(
      ladderDetails.lad_cash_needed,
      orderObject.order_user_id,
      tradingMode,
      res
    );

    const sellOrderDetails = {
      order_id: orderObject.order_id,
      order_type: "SELL",
      order_status: "OPEN",
      order_ladder_name: orderObject.order_ladder_name,
      order_user_id: orderObject.order_user_id,
      order_position_id: orderObject.order_position_id,
      order_ladder_id: orderObject.order_ladder_id,
      order_automated: 1,
      order_open_price: open_price,
      order_trading_mode: orderObject.order_trading_mode,
      order_units: -ladderDetails.lad_current_quantity,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: orderObject.order_exchange,
      order_ticker_id: orderObject.order_ticker_id,
      order_stock_name: orderObject.order_stock_name,
    };

    if (
      isInitialBuy == false &&
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "SELL"
    ) {
      let type = `SELL Trade Execute`;
      let jsonData = {};
      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );

      const findUnsettledTrades = await dd_trades.findAll({
        where: {
          trade_ladder_id: ladderId,
          trade_status: "UNSETTLED",
        },
        raw: true,
      });

      let profit = 0;
      findUnsettledTrades.forEach((trade) => {
        profit +=
          trade.trade_total_units *
          (convertToCurrency(brokerOrderDetails.executedPrice) -
            convertToCurrency(trade.trade_execution_price));
      });

      jsonData.ticketNumber = order.id;
      jsonData.sellQuantity = brokerOrderDetails.executedUnits;
      jsonData.profit = convertToCurrency(profit.toFixed(2));

      await create_user_activity(
        `${sellOrderDetails.order_stock_name} Sell Order Executed.`,
        order.userId,
        sellOrderDetails.order_ladder_id,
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

      const extraCashGenerated = await calculateExtraCashGenerated(
        cashGain,
        sellOrderDetails.order_id,
        sellOrderDetails.order_ladder_id,
        res
      );

      const { totalRealizedProfit, totalUnsoldStockCashGain } =
        await calculateRealizedProfitAndUnsoldStocksCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice,
          sellOrderDetails.order_ladder_id,
          extraCashGenerated,
          res
        );

      await updateOrderStatusParameters(
        sellOrderDetails.order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        res
      );

      await updateNumberOfTradesCountOfLadder(
        sellOrderDetails.order_ladder_id
      );
      await updateLadderRecentOrderAndPrevNextParameters(
        sellOrderDetails.order_ladder_id,
        sellOrderDetails.order_id
      );

      await addLadderCashNeededInAccountUnallocatedCash(
        cashGain,
        orderObject.order_user_id,
        tradingMode,
        res
      );

      const unsettledTrades = await dd_trades.findAll({
        where: {
          trade_ladder_id: ladderId,
          trade_status: "UNSETTLED",
        },
        raw: true,
      });

      await updateCumulativeExtraCashGenerated(
        sellOrderDetails.order_ladder_id,
        sellOrderDetails.order_id,
        orderObject.order_user_id,
        res
      );

      if (unsettledTrades.length > 0) {
        let totalUnsettledUnits = 0;
        await Promise.all(
          unsettledTrades.map(async (trade) => {
            totalUnsettledUnits += trade.trade_unsettled_trade_units;

            trade.trade_status = "SETTLED";
            trade.trade_unsettled_trade_units = 0;

            await dd_trades.update({ trade_status: "SETTLED", trade_unsettled_trade_units: 0 },
              {
                where: {
                  trade_ladder_id: ladderId,
                  trade_status: "UNSETTLED",
                },
                raw: true,
              }
            );
          })
        );

        const position = await dd_positions.findOne({
          where: {
            postn_user_id: orderObject.order_user_id,
            postn_ticker_id: unsettledTrades[0].trade_ticker_id,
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

      await dd_ladders_implementation.update(
        { lad_status: "INACTIVE", lad_deleted: 1 },
        { where: { lad_id: ladderId } }
      );
    }

  } catch (error) {
    throw error;
  }
};

const checkSellOrderForPositionReachedToSimulatedPrice = async (
  orderList,
  userId,
  tradingMode,
  isInitialBuy,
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

  let isSellOrderExecuted = false;

  for (let orderObject of orders) {
    try {
      if (orderObject.order_follow_up == "NO_FOLLOW_UP") {
        const { order_position_id: postnId, order_open_price: limitPrice } =
          orderObject;
        const productType = "LIMIT";

        let tickerName = null;
        let tickerId = null;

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

        const stockData = await dd_user_stock.findOne({
          attributes: ["us_simulated_price"],
          where: {
            user_id: orderObject.order_user_id,
            us_ticker_id: laders[0].lad_ticker_id,
            isDeleteUserStock: false,
          },
          raw: true,
        });

        const ltpStockPrice = await dd_stock.findOne({
          where: {
            ticker_id: laders[0].lad_ticker_id,
          },
          attributes: ["ticker_price"],
          raw: true,
        });

        let price;
        if (tradingMode === "REALTIME-PAPER" || tradingMode === "REAL") {
          price = ltpStockPrice.ticker_price; // Use the broker-provided price
        } else if (tradingMode === "SIMULATION-PAPER") {
          console.log("stockData_____", stockData);
          price = stockData.us_simulated_price; // Use the simulated price
        }

        await create_user_activity(
          `Retrieved Market price (${convertToCurrency(price).toFixed(
            2
          )}) for ${orderObject.order_stock_name}.`,
          userId,
          null,
          {},
          "Fetch Details",
          3,
          null,
          res
        );

        if (laders) {
          tickerId = laders[0].lad_ticker_id;
        }

        let currentExecutedUnits = 0;
        let currentExtraCashGenerated = 0;
        let currentTotalRealizedProfit = 0;
        let currentTotalUnsoldStockCashGain = 0;
        let currentCashGain = 0;
        let currentExecutedPrice = 0;
        let executionStatus = null;

        for (let ladder of laders) {
          const order = {
            id: orderObject.order_id,
            units: -ladder.lad_current_quantity,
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
            brokerOrderDetails.status == "Rejected" &&
            brokerOrderDetails.orderType == "SELL"
          ) {
            await create_user_activity(
              `${orderObject.order_type} order ${orderObject.order_id
              } is not executed. Because market price (${convertToCurrency(
                price
              ).toFixed(2)}) ${"is not greater than or equal"} to ${orderObject.order_type
              } price (${convertToCurrency(
                orderObject.order_open_price
              ).toFixed(2)}).`,
              orderObject.order_user_id,
              ladder.lad_id,
              {},
              "Calculate Details",
              2,
              null,
              res
            );
            break;
          }

          if (
            isInitialBuy == false &&
            brokerOrderDetails.status == "Executed" &&
            brokerOrderDetails.orderType == "SELL"
          ) {
            orderObject.order_ladder_id = ladder.lad_id;
            await dd_orders.update(
              { order_ladder_id: ladder.lad_id },
              {
                where: {
                  order_id: orderObject.order_id,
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
            //   orderObject.order_id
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
              `${orderObject.order_stock_name} Sell Order Executed.`,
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

            const extraCashGenerated = await calculateExtraCashGenerated(
              cashGain,
              orderObject.order_id,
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
            await updateOrdersTradeRelationParameters(
              orderObject.order_id,
              null,
              ladder.lad_id,
              null,
              res
            );

            // await updateOrderStatusParameters(
            //   orderObject.order_id,
            //   "CLOSED",
            //   brokerOrderDetails.executedUnits,
            //   cashGain,
            //   brokerOrderDetails.executedPrice,
            //   res
            // );

            // await updateOrderPerformanceParameters(
            //   orderObject.order_id,
            //   totalRealizedProfit,
            //   extraCashGenerated,
            //   res
            // );

            const previousTradeId = await findPreviousTradeId(
              ladder.lad_id,
              orderObject.order_user_id,
              res
            );

            const cashNeededForCurrentOrder =
              await calculateCashNeededForCurrentOrder(orderObject, ladder);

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
              orderObject.order_open_price,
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
              orderObject.order_id,
              previousTradeId,
              null,
              null,
              res
            );
            console.log("at line number 3689");
            // await updateLadderRecentOrderAndPrevNextParameters(
            //   ladder.lad_id,
            //   orderObject.order_id
            // );
            console.log("at line number 3694");
            const positionDetails = await createOrUpdatePosition(
              cashGain,
              brokerOrderDetails.executedUnits,
              totalRealizedProfit,
              extraCashGenerated,
              orderObject,
              totalUnsoldStockCashGain,
              res
            );
            console.log("at line number 3704");
            await updateAccountPerformanceParameters(
              orderObject,
              totalRealizedProfit,
              extraCashGenerated
            );
            console.log("at line number 3710");
            await updateAccountCalculatedValuesParameters(
              orderObject,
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
              orderObject.order_id,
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
            orderObject.order_id,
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
                order_id: orderObject.order_id,
              },
            }
          );

          await dd_positions.update(
            { postn_position_status: "CLOSED" },
            { where: { postn_id: postnId } }
          );

          await dd_ladders_implementation.update(
            { lad_status: "INACTIVE", lad_deleted: 1 },
            {
              where: { lad_position_id: postnId },
            }
          );
        }
      } else {
        continue;
      }
    } catch (error) {
      console.log(error);
      return errorResponse(res, 500);
    }
  }

  return isSellOrderExecuted;
};
const executeClosePositionSellOrderForRealTrading = async (
  res,
  orderObject,
  brokerOrderDetails,
  isInitialBuy
) => {
  try {
    if (orderObject.order_follow_up == "NO_FOLLOW_UP") {
      const laders = await dd_ladders_implementation.findAll({
        where: {
          lad_position_id: orderObject.order_position_id,
          lad_deleted: 0,
          lad_current_quantity: { [Op.gt]: 0 },
          isDeleteLadImp: false,
        },
        order: [["createdAt", "ASC"]],
        raw: true,
      });

      // let currentExecutedUnits = 0;
      let currentExtraCashGenerated = 0;
      let currentTotalRealizedProfit = 0;
      let currentTotalUnsoldStockCashGain = 0;
      let currentCashGain = 0;

      for (let ladder of laders) {
        const order = {
          id: orderObject.order_id,
          units: -ladder.lad_current_quantity,
          price: orderObject.order_open_price,
          productType: "LIMIT",
          orderType: orderObject.order_type,
          tickerId: orderObject.order_ticker_id,
          userId: orderObject.order_user_id,
          tradingMode: tradingMode,
        };

        if (
          isInitialBuy == false &&
          brokerOrderDetails.status == "Rejected" &&
          brokerOrderDetails.orderType == "SELL"
        ) {
          await cancelRealOrder(orderObject.order_user_id, orderObject);
        }

        if (
          isInitialBuy == false &&
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "SELL"
        ) {
          orderObject.order_ladder_id = ladder.lad_id;
          await dd_orders.update(
            { order_ladder_id: ladder.lad_id },
            {
              where: {
                order_id: orderObject.order_id,
              },
            }
          );

          // currentExecutedPrice += brokerOrderDetails.executedPrice;
          // currentExecutedUnits += order.units;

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
            `${orderObject.order_stock_name} Sell Order Executed.`,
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
            order.units,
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

          const extraCashGenerated = await calculateExtraCashGenerated(
            cashGain,
            orderObject.order_id,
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
              order.units,
              brokerOrderDetails.executedPrice,
              ladder.lad_id,
              extraCashGenerated,
              res
            );

          currentTotalRealizedProfit += totalRealizedProfit;
          currentTotalUnsoldStockCashGain += totalUnsoldStockCashGain;

          console.log("at line number 3600");
          await updateOrderTradesParameters(
            orderObject.order_id,
            order.units,
            brokerOrderDetails.executedPrice
          );

          console.log("realizedProfit", totalRealizedProfit);

          await updateOrdersTradePerformanceParameters(
            orderObject.order_id,
            totalRealizedProfit,
            res
          );
          await updateOrdersTradeRelationParameters(
            orderObject.order_id,
            null,
            ladder.lad_id,
            null,
            res
          );

          // await updateOrderStatusParameters(
          //   orderObject.order_id,
          //   "CLOSED",
          //   order.units,
          //   cashGain,
          //   brokerOrderDetails.executedPrice,
          //   res
          // );

          // await updateOrderPerformanceParameters(
          //   orderObject.order_id,
          //   totalRealizedProfit,
          //   extraCashGenerated,
          //   res
          // );

          const previousTradeId = await findPreviousTradeId(
            ladder.lad_id,
            orderObject.order_user_id,
            res
          );

          const cashNeededForCurrentOrder =
            await calculateCashNeededForCurrentOrder(orderObject, ladder);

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
            order.units,
            true,
            orderObject.order_open_price,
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
            orderObject.order_id,
            previousTradeId,
            null,
            null,
            res
          );
          console.log("at line number 3689");
          // await updateLadderRecentOrderAndPrevNextParameters(
          //   ladder.lad_id,
          //   orderObject.order_id
          // );
          console.log("at line number 3694");
          const positionDetails = await createOrUpdatePosition(
            cashGain,
            order.units,
            totalRealizedProfit,
            extraCashGenerated,
            orderObject,
            totalUnsoldStockCashGain,
            res
          );
          console.log("at line number 3704");
          await updateAccountPerformanceParameters(
            orderObject,
            totalRealizedProfit,
            extraCashGenerated
          );
          console.log("at line number 3710");
          await updateAccountCalculatedValuesParameters(
            orderObject,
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
            orderObject.order_id,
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

      if (brokerOrderDetails.status == "Executed") {
        await updateOrderStatusParameters(
          orderObject.order_id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          currentCashGain,
          brokerOrderDetails.executedPrice,
          res
        );

        await Promise.all(
          laders.map(async (ladder) => {
            await updateNumberOfTradesCountOfLadder(ladder.lad_id);
          })
        );

        await dd_orders.update({ order_ladder_id: null }, {
          where: {
            order_id: orderObject.order_id,
          },
        });

        await dd_positions.update({ postn_position_status: "CLOSED" },
          { where: { postn_id: orderObject.order_position_id } }
        );

        await dd_ladders_implementation.update(
          { lad_status: "INACTIVE", lad_deleted: 1 },
          {
            where: { lad_position_id: orderObject.order_position_id },
          }
        );
      }
    }
  } catch (error) {
    throw error;
  }
};

const checkPartialOrderReachedToTheirExecutedPrice = async (userId, res) => {
  let checkPartialOrderExecuted = false;
  try {
    const ladders = await dd_ladders_implementation.findAll({
      where: { lad_user_id: userId, lad_deleted: 0, isDeleteLadImp: false },
      raw: true,
    });
    for (const ladder of ladders) {
      let isPartialOrderExecuted = false;
      const tradingMode = ladder.lad_trading_mode;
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
        },
        raw: true,
      });

      const simulatedPriceData = await dd_selected_stocks.findOne({
        attributes: ["ss_simulated_price"],
        where: { ss_ticker_id: ladderDetails.lad_ticker_id, ss_reg_id: userId },
        raw: true,
      });

      const simulatedPrice = simulatedPriceData
        ? convertToCurrency(simulatedPriceData.ss_simulated_price)
        : null;

      if (partialOrderDetails) {
        await create_user_activity(
          `Checking if PARTIAL_NO_FOLLOW_UP order ID ${partialOrderDetails.order_id} is executable.`,
          userId,
          partialOrderDetails.order_ladder_id,
          {},
          "Fetch Details",
          2,
          null,
          res
        );
        if (partialOrderDetails.order_type == "SELL") {
          if (
            simulatedPrice <
            convertToCurrency(partialOrderDetails.order_open_price)
          ) {
            checkPartialOrderExecuted = false;
          } else {
            console.log(
              "simulatedPrice convertToCurrency(partialOrderDetails.order_open_price)",
              simulatedPrice,
              convertToCurrency(partialOrderDetails.order_open_price)
            );
            checkPartialOrderExecuted = true;
            isPartialOrderExecuted = true;
          }
        } else {
          if (
            simulatedPrice >
            convertToCurrency(partialOrderDetails.order_open_price)
          ) {
            checkPartialOrderExecuted = false;
          } else {
            console.log(
              "simulatedPrice convertToCurrency(partialOrderDetails.order_open_price)",
              simulatedPrice,
              convertToCurrency(partialOrderDetails.order_open_price)
            );
            checkPartialOrderExecuted = true;
            isPartialOrderExecuted = true;
          }
        }
      } else {
        isPartialOrderExecuted = false;
      }

      if (!isPartialOrderExecuted) {
        continue;
      }

      let orderDetails = {
        order_id: partialOrderDetails.order_id,
        order_type: partialOrderDetails.order_type,
        order_status: partialOrderDetails.order_status,
        order_ladder_name: partialOrderDetails.order_ladder_name,
        order_user_id: userId,
        order_position_id: partialOrderDetails.order_position_id,
        order_ladder_id: partialOrderDetails.order_ladder_id,
        order_automated: 1,
        order_open_price: simulatedPrice,
        order_trading_mode: partialOrderDetails.order_trading_mode,
        order_units: partialOrderDetails.order_units,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: partialOrderDetails.order_exchange,
        order_ticker_id: partialOrderDetails.order_ticker_id,
        order_stock_name: partialOrderDetails.order_stock_name,
      };

      const order = {
        id: partialOrderDetails.order_id,
        units: partialOrderDetails.order_units,
        price: partialOrderDetails.order_open_price,
        productType: "MARKET",
        orderType: orderDetails.order_type,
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
          `${orderDetails.order_stock_name} Partial Sell Order Executed.`,
          order.userId,
          partialOrderDetails.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        // type = `buyOrderClosed`;

        // await create_user_activity(
        //   `${orderDetails.order_stock_name} Buy Order Closed.`,
        //   order.userId,
        //   partialOrderDetails.order_ladder_id,
        //   jsonData,
        //   type,
        //   res
        // );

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

        const extraCashGenerated = await calculateExtraCashGenerated(
          cashGain,
          partialOrderDetails.order_id,
          partialOrderDetails.order_ladder_id,
          res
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
        await updateOrdersTradeRelationParameters(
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
          res
        );
        await updateNumberOfTradesCountOfLadder(
          partialOrderDetails.order_ladder_id
        );
        await updateOrderPerformanceParameters(
          partialOrderDetails.order_id,
          totalRealizedProfit,
          extraCashGenerated,
          res
        );

        let previousTradeId = null;

        previousTradeId = await findPreviousTradeId(
          partialOrderDetails.order_ladder_id,
          partialOrderDetails.order_user_id,
          res
        );

        const cashNeededForCurrentOrder =
          await calculateCashNeededForCurrentOrder(
            partialOrderDetails,
            ladderDetails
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
        const cashNeededForPreviousOrder =
          await calculateCashNeededForPreviousOrder(ladderDetails);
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
          res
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
          res
        );

        await updateAccountPerformanceParameters(
          partialOrderDetails,
          totalRealizedProfit,
          extraCashGenerated
        );

        await updateAccountCalculatedValuesParameters(
          partialOrderDetails,
          totalUnsoldStockCashGain,
          differenceInPrevAndCurrentcashNeededOfALadder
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
          `${orderDetails.order_stock_name} Partial BUY Order Executed.`,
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

        const extraCashGenerated = await calculateExtraCashGenerated(
          cashGain,
          partialOrderDetails.order_id,
          partialOrderDetails.order_ladder_id,
          res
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
        await updateOrdersTradeRelationParameters(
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
          res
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

        const cashNeededForCurrentOrder =
          await calculateCashNeededForCurrentOrder(
            partialOrderDetails,
            ladderDetails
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
            partialOrderDetails.order_open_price,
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
          res
        );

        await updateAccountPerformanceParameters(
          partialOrderDetails,
          0,
          extraCashGenerated
        );

        await updateAccountCalculatedValuesParameters(
          partialOrderDetails,
          cashGain,
          differenceInPrevAndCurrentcashNeededOfALadder
        );

        await updateCumulativeExtraCashGenerated(
          partialOrderDetails.order_ladder_id,
          partialOrderDetails.order_id,
          userId,
          res
        );
      }
    }
  } catch (error) {
    console.log("error", error);
    errorResponse(res, 500);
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
    updateOrderData.previous_ladder_order_id =
      ladderDetails.lad_recent_order_id;
    updateOrderData.next_ladder_order_id = null;

    await dd_orders.update(updateOrderData, {
      where: { order_id: orderId },
    });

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
    updateOrderData.previous_ladder_order_id = null;
    updateOrderData.next_ladder_order_id = null;

    await dd_orders.update(updateOrderData, {
      where: { order_id: orderId },
    });

    // await dd_orders.update({
    //   next_ladder_order_id: orderId
    // }, {
    //   where: { order_id: ladderDetails.lad_recent_order_id },
    // });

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

        const extraCashGenerated = await calculateExtraCashGenerated(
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
          res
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
          res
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

        const extraCashGenerated = await calculateExtraCashGenerated(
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
          res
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
          res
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
    jsonData.sell_entry = convertToCurrency(sellOrderObject.order_open_price);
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
    jsonData.buy_entry = convertToCurrency(buyOrderObject.order_open_price);
    jsonData.buyQuantity = convertToUnits(buyOrderObject.order_units);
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
  userId,
) => {
  try {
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
        `${partialOrderDetails.order_stock_name} Partial Sell Order Executed.`,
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

      const extraCashGenerated = await calculateExtraCashGenerated(
        cashGain,
        partialOrderDetails.order_id,
        partialOrderDetails.order_ladder_id,
        res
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
      await updateOrdersTradeRelationParameters(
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
        res
      );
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

      const cashNeededForCurrentOrder =
        await calculateCashNeededForCurrentOrder(
          partialOrderDetails,
          ladderDetails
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
      const cashNeededForPreviousOrder =
        await calculateCashNeededForPreviousOrder(ladderDetails);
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
        res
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
        res
      );

      await updateAccountPerformanceParameters(
        partialOrderDetails,
        totalRealizedProfit,
        extraCashGenerated
      );

      await updateAccountCalculatedValuesParameters(
        partialOrderDetails,
        totalUnsoldStockCashGain,
        differenceInPrevAndCurrentcashNeededOfALadder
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
        `${partialOrderDetails.order_stock_name} Partial BUY Order Executed.`,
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

      const extraCashGenerated = await calculateExtraCashGenerated(
        cashGain,
        partialOrderDetails.order_id,
        partialOrderDetails.order_ladder_id,
        res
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
      await updateOrdersTradeRelationParameters(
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
        res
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

      const cashNeededForCurrentOrder =
        await calculateCashNeededForCurrentOrder(
          partialOrderDetails,
          ladderDetails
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
          partialOrderDetails.order_open_price,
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
        res
      );

      await updateAccountPerformanceParameters(
        partialOrderDetails,
        0,
        extraCashGenerated
      );

      await updateAccountCalculatedValuesParameters(
        partialOrderDetails,
        cashGain,
        differenceInPrevAndCurrentcashNeededOfALadder
      );

      await updateCumulativeExtraCashGenerated(
        partialOrderDetails.order_ladder_id,
        partialOrderDetails.order_id,
        userId,
        res
      );
    }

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
  res,
  createRealTradingOrder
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
      `${orderObject.order_stock_name} Replicate BUY Order Executed.`,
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

    const extraCashGenerated = await calculateExtraCashGenerated(
      cashGain,
      orderObject.order_id,
      orderObject.order_ladder_id,
      res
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

    const cashNeededForCurrentOrder = await calculateCashNeededForCurrentOrder(
      orderObject,
      ladderDetails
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
        orderObject.order_open_price,
        cashNeededForCurrentOrder,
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
      res
    );

    await updateAccountPerformanceParameters(
      orderObject,
      0,
      extraCashGenerated
    );

    await updateAccountCalculatedValuesParameters(
      orderObject,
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

    await updateCumulativeExtraCashGenerated(
      orderObject.order_ladder_id,
      orderObject.order_id,
      userId,
      res
    );

    if (createdTradeDetails.status == true) {

      let type = `Trade Replication`;
      let jsonData = {};

      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = order.id;
      jsonData.buyQuantity = order.units;
      await create_user_activity(
        `${orderObject.order_stock_name} Trade Replicated.`,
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

      type = `Open Order`;
      jsonData = {};
      jsonData.sell_entry = convertToCurrency(orderObject.follow_up_price);
      jsonData.sellQuantity = convertToUnits(orderObject.order_units);
      await create_user_activity(
        `${sellOrderObject.order_stock_name} Replicate Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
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
    jsonData.buyQuantity = order.units;
    jsonData.profit = convertToCurrency(
      (
        -order.units *
        (convertToCurrency(brokerOrderDetails.executedPrice) -
          convertToCurrency(purchasePrice))
      ).toFixed(2)
    );
    await create_user_activity(
      `${orderObject.order_stock_name} Sell Order Executed.`,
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

    const extraCashGenerated = await calculateExtraCashGenerated(
      cashGain,
      orderObject.order_id,
      orderObject.order_ladder_id,
      res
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

    console.log("realizedProfit", totalRealizedProfit);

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

    const previousTradeId = orderObject.manual_order_trade_id;

    const cashNeededForCurrentOrder = await calculateCashNeededForCurrentOrder(
      orderObject,
      ladderDetails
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
      res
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

    await updateCumulativeExtraCashGenerated(
      orderObject.order_ladder_id,
      orderObject.order_id,
      userId,
      res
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
  res,
) => {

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
    `${orderObject.order_stock_name} Reduce Sell Order Executed.`,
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

  const extraCashGenerated = await calculateExtraCashGenerated(
    cashGain,
    orderObject.order_id,
    orderObject.order_ladder_id,
    res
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

  const previousTradeId = await findPreviousTradeId(
    orderObject.order_ladder_id,
    orderObject.order_user_id,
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
      `${orderObject.order_stock_name} Reduce Trade successful.`,
      order.userId,
      orderObject.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );
  }

  const cashNeededForCurrentOrder = await calculateCashNeededForCurrentOrder(
    orderObject,
    ladderDetails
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
    res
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
    res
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

  await updateCumulativeExtraCashGenerated(
    orderObject.order_ladder_id,
    orderObject.order_id,
    userId,
    res
  );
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
    const isSellOrderForPositionExecuted =
      await checkSellOrderForPositionReachedToSimulatedPrice(
        orderList,
        userId,
        tradingMode,
        isInitialBuy,
        res
      );

    const checkSellOrderForLadderExecuted = await checkSellOrderForLadder(
      userId,
      tradingMode,
      res
    );

    const checkPartialOrderExecuted =
      await checkPartialOrderReachedToTheirExecutedPrice(userId, res);

    if (
      isSellOrderForPositionExecuted ||
      checkSellOrderForLadderExecuted ||
      checkPartialOrderExecuted
    ) {
      console.log(
        "isSellOrderForPositionExecuted checkSellOrderForLadderExecuted checkPartialOrderExecuted",
        isSellOrderForPositionExecuted,
        checkSellOrderForLadderExecuted,
        checkPartialOrderExecuted
      );
      return { rejectedOrdersList: [] };
    }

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

      // Access price
      const stockData = await dd_user_stock.findOne({
        attributes: ["us_simulated_price"],
        where: {
          user_id: orderObject.order_user_id,
          us_ticker_id: orderObject.order_ticker_id,
          isDeleteUserStock: false,
        },
        raw: true,
      });

      const ltpStockPrice = await dd_stock.findOne({
        where: {
          ticker_id: orderObject.order_ticker_id,
        },
        attributes: ["ticker_price"],
        raw: true,
      });

      let price;

      // Determine which price to use based on the trading mode
      if (tradingMode === "REALTIME-PAPER" || tradingMode === "REAL") {
        price = ltpStockPrice.ticker_price; // Use the broker-provided price
      } else if (tradingMode === "SIMULATION-PAPER") {
        console.log("stockData_____", stockData);
        price = stockData.us_simulated_price; // Use the simulated price
      }

      await create_user_activity(
        `Price changed. Retrieved Market price (${convertToCurrency(
          price
        ).toFixed(2)}) for ${orderObject.order_stock_name}.`,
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

      if (parseInt(price) < parseInt(ladderDetails.lad_target_price)) {
        if (
          orderObject.order_type == "SELL" &&
          orderObject.order_follow_up == "Buy&Sell"
        ) {
          const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
            orderObject.order_ladder_id
          );

          const ladderQuantity = await fetchLadderQuantity(
            orderObject.order_ladder_id
          );

          if (ladderQuantity > ladderDefaultBuySellQty) {
            const { isSellOrderExecuted } =
              await checkRecentTradeUnitWithSellOrderUnits(
                orderObject,
                ladderDetails,
                userId,
                price,
                orderObject.order_ladder_id,
                res
              );

            if (isSellOrderExecuted) {
              continue;
            }
          }
        }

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
        }

        if (
          isInitialBuy == true &&
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "BUY"
        ) {
          await scheduleCronJob(
            userId,
            orderObject.order_ladder_id,
            res,
            orderObject.order_id
          );

          let type = `BUY Trade Execute`;
          let jsonData = {};

          jsonData.trade_exe_price = convertToCurrency(
            brokerOrderDetails.executedPrice
          );
          jsonData.ticketNumber = order.id;
          jsonData.buyQuantity = order.units;

          await create_user_activity(
            `${orderObject.order_stock_name} BUY Order Executed.`,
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

          const cashNeededForCurrentOrder =
            await calculateCashNeededForCurrentOrder(
              orderObject,
              ladderDetails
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
          const cashNeededForPreviousOrder = ladderDetails.lad_cash_needed;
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
              res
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
            res
          );

          if (checkTickerPositionExist) {
            await updateLadderRelationParameters(
              orderObject.order_ladder_id,
              null,
              positionDetails.postn_id,
              res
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

          console.log("positionDetails_____", positionDetails);

          await updateAccountPerformanceParameters(
            orderObject,
            0,
            extraCashGenerated
          );

          await updateAccountCalculatedValuesParameters(
            orderObject,
            cashGain,
            differenceInPrevAndCurrentcashNeededOfALadder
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

          const dummyPricesAndQtyObject = await checkWithPricesDummy(
            orderObject.order_open_price,
            ladderStepSize,
            ladderDefaultBuySellQty,
            res
          );

          const limitOrderBuyPrice = dummyPricesAndQtyObject.buyPrice;
          const limitOrderBuyQty = dummyPricesAndQtyObject.buyQty;
          const limitOrderSellPrice = dummyPricesAndQtyObject.sellPrice;
          const limitOrderSellQty = dummyPricesAndQtyObject.sellQty;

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
          brokerOrderDetails.orderType == "BUY"
        ) {
          console.log("BUY Order Executed.");
          await scheduleCronJob(
            userId,
            orderObject.order_ladder_id,
            res,
            orderObject.order_id
          );

          let type = `BUY Trade Execute`;
          let jsonData = {};

          jsonData.trade_exe_price = convertToCurrency(
            brokerOrderDetails.executedPrice
          );
          jsonData.ticketNumber = order.id;
          jsonData.buyQuantity = order.units;

          await create_user_activity(
            `${orderObject.order_stock_name} BUY Order Executed.`,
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

          const extraCashGenerated = await calculateExtraCashGenerated(
            cashGain,
            orderObject.order_id,
            orderObject.order_ladder_id,
            res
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
            null,
            extraCashGenerated,
            res
          );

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

          const cashNeededForCurrentOrder =
            await calculateCashNeededForCurrentOrder(
              orderObject,
              ladderDetails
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
              orderObject.order_open_price,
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
            res
          );

          console.log("positionDetails", positionDetails);
          await updateAccountPerformanceParameters(
            orderObject,
            0,
            extraCashGenerated
          );

          await updateAccountCalculatedValuesParameters(
            orderObject,
            cashGain,
            differenceInPrevAndCurrentcashNeededOfALadder
          );
          if (createdTradeDetails.status == true) {
            console.log("positionDetails____", positionDetails);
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
              previous_ladder_order_id: orderObject.previous_ladder_order_id,
              order_status: "OPEN",
              order_id: { [Op.ne]: orderObject.order_id },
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

            type = `sellOrderClosed`;
            await create_user_activity(
              `${orderToCancel.order_stock_name} Sell Order Closed. ${orderToCancel.order_id}`,
              order.userId,
              orderToCancel.order_ladder_id,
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
          const result = await checkWithPrice(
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

              const orderRejectedList = await executeOrderForSimulation(
                orderListCreated,
                false,
                res,
                userId,
                tradingMode,
                true
              );
              // console.log("Order List Created:", orderListCreated);
              console.log("recursion", recursion);
              console.log(
                "here is the orderRejectedList ",
                orderRejectedList,
                !recursion && orderRejectedList.rejectedOrdersList.length == 1
              );

              // if(orderRejectedList.rejectedOrdersList.length == 1){
              //   await create_user_activity(
              //     `we got cancel order ${orderRejectedList.rejectedOrdersList[0].order_id}`,
              //     userId,
              //     2707,
              //     {},
              //     "Create Ladder",
              //     res
              //   );
              // }

              // if (
              //   !recursion &&
              //   orderRejectedList.rejectedOrdersList.length == 1
              // ) {
              //   await create_user_activity(
              //     ` step 6 with Cancelling simulated orders.`,
              //     userId,
              //     2707,
              //     {},
              //     "Create Ladder",
              //     res
              //   );
              //   console.log("Cancelling simulated orders.");
              //   await cancelSimulatedOrder(
              //     orderRejectedList.rejectedOrdersList[0].order_id,
              //     res,
              //     orderObject.order_id
              //   );
              // }
            }
          }
        } else if (
          isInitialBuy == false &&
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "SELL"
        ) {
          await scheduleCronJob(
            userId,
            orderObject.order_ladder_id,
            res,
            orderObject.order_id
          );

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
            `${orderObject.order_stock_name} Sell Order Executed.`,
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

          const extraCashGenerated = await calculateExtraCashGenerated(
            cashGain,
            orderObject.order_id,
            orderObject.order_ladder_id,
            res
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

          const previousTradeId = await findPreviousTradeId(
            orderObject.order_ladder_id,
            orderObject.order_user_id,
            res
          );

          const cashNeededForCurrentOrder =
            await calculateCashNeededForCurrentOrder(
              orderObject,
              ladderDetails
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
          const cashNeededForPreviousOrder =
            await calculateCashNeededForPreviousOrder(ladderDetails);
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
            res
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
          const positionDetails = await createOrUpdatePosition(
            cashGain,
            brokerOrderDetails.executedUnits,
            totalRealizedProfit,
            extraCashGenerated,
            orderObject,
            totalUnsoldStockCashGain,
            res
          );
          console.log("at line number 3704");
          await updateAccountPerformanceParameters(
            orderObject,
            totalRealizedProfit,
            extraCashGenerated
          );
          console.log("at line number 3710");
          await updateAccountCalculatedValuesParameters(
            orderObject,
            totalUnsoldStockCashGain,
            differenceInPrevAndCurrentcashNeededOfALadder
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
              previous_ladder_order_id: orderObject.previous_ladder_order_id,
              order_status: "OPEN",
              order_id: { [Op.ne]: orderObject.order_id },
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
              `${orderToCancel.order_stock_name} Buy Order Closed. ${orderToCancel.order_id}`,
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
          const result = await checkWithPrice(
            convertToCurrency(tickerActualPrice[0].us_simulated_price),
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

            const orderListCreated = await handleLimitOrders(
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

            let orderRejectedList;
            if (orderListCreated.length > 0) {
              orderRejectedList = await executeOrderForSimulation(
                orderListCreated,
                false,
                res,
                userId,
                tradingMode,
                true
              );
            }

            // if (!orderRejectedList || orderRejectedList.length === 0) {
            // } else {
            //   if (
            //     !recursion &&
            //     orderRejectedList.rejectedOrdersList.length == 1
            //   ) {
            //     console.log("in if condition as ", orderRejectedList);
            //     console.log("hello before the cancelSimulatedOrders line 3941");
            //     await cancelSimulatedOrder(
            //       orderRejectedList.rejectedOrdersList[0].order_id,
            //       res
            //     );
            //   }
            // }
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
              `${orderObject.order_stock_name} Sell Order Executed.`,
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
            const extraCashGenerated = await calculateExtraCashGenerated(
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
            await updateNumberOfTradesCountOfLadder(
              orderObject.order_ladder_id
            );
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

            const cashNeededForCurrentOrder =
              await calculateCashNeededForCurrentOrder(
                orderObject,
                ladderDetails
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
            const cashNeededForPreviousOrder =
              await calculateCashNeededForPreviousOrder(ladderDetails);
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
              res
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
              res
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

            const orderToCancel = await dd_orders.findOne({
              where: {
                previous_ladder_order_id: orderObject.previous_ladder_order_id,
                order_status: "OPEN",
                order_id: { [Op.ne]: orderObject.order_id },
              },
              raw: true,
            });

            if (orderToCancel) {
              await create_user_activity(
                `Order to cancel is ${orderToCancel.order_id}.`,
                userId,
                2707,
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
                `${orderObject.order_stock_name} Buy Order Closed. ${orderToCancel.order_id}`,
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
          }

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
            let buyOrderObject = {
              order_type: "BUY",
              order_status: "OPEN",
              order_ladder_name: orderObject.order_ladder_name,
              order_user_id: orderObject.order_user_id,
              order_position_id: orderObject.order_position_id,
              order_ladder_id: orderObject.order_ladder_id,
              order_automated: 1,
              order_open_price: currentPrice,
              order_trading_mode: orderObject.order_trading_mode,
              order_units: ladderDetails.lad_default_buy_sell_quantity,
              order_closed_units: 0,
              order_cash_gain: 0,
              order_realized_profit: 0,
              order_exchange: orderObject.order_exchange,
              order_ticker_id: orderObject.order_ticker_id,
              order_stock_name: orderObject.order_stock_name,
              previous_ladder_order_id: orderObject.order_id,
            };

            const buyOrderDetails = await createOrder(
              buyOrderObject,
              orderObject.order_trading_mode
            );

            type = `Open Order`;
            jsonData = {};
            jsonData.buy_entry = convertToCurrency(currentPrice);
            jsonData.buyQuantity = convertToUnits(
              ladderDetails.lad_default_buy_sell_quantity
            );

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

            return { rejectedOrdersList: rejectedOrders };
          } else {
            await dd_ladders_implementation.update(
              { lad_status: "INACTIVE" },
              { where: { lad_user_id: orderObject.order_user_id } }
            );
            return { rejectedOrdersList: rejectedOrders };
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

// const executeOrderForRealTrading = async (
//   orderObject,
//   isInitialBuy,
//   res,
//   userId,
//   tradingMode,
//   order_status
// ) => {
//   try {
//     const order = {
//       id: orderObject.order_id,
//       units: orderObject.order_units,
//       price: orderObject.order_open_price,
//       productType: "LIMIT",
//       orderType: orderObject.order_type,
//       tickerId: orderObject.order_ticker_id,
//       userId: orderObject.order_user_id,
//       tradingMode: tradingMode,
//       broker_order_id: orderObject.broker_order_id,
//       broker_uid: orderObject.broker_uid,
//       order_status: order_status
//     };

//     const ladderDetails = await dd_ladders_implementation.findByPk(
//       orderObject.order_ladder_id,
//       {
//         raw: true,
//       }
//     );

//     const ltpStockPrice = await dd_stock.findOne({
//       where: {
//         ticker_id: orderObject.order_ticker_id,
//       },
//       attributes: ["ticker_price"],
//       raw: true,
//     });

//     const price = ltpStockPrice.ticker_price;

//     let brokerOrderDetails = await realTradingBroker(order);

//     if (brokerOrderDetails.status == "Rejected") {
//       await cancelRealOrder(orderObject.order_user_id, orderObject);
//     }

//     if (parseInt(orderObject.order_open_price) < parseInt(ladderDetails.lad_target_price)) {
//       if (
//         isInitialBuy == true &&
//         brokerOrderDetails.status == "Executed" &&
//         brokerOrderDetails.orderType == "BUY"
//       ) {
//         await scheduleCronJob(
//           userId,
//           orderObject.order_ladder_id,
//           res,
//           orderObject.order_id
//         );

//         let type = `BUY Trade Execute`;
//         let jsonData = {};

//         jsonData.trade_exe_price = convertToCurrency(
//           brokerOrderDetails.executedPrice
//         );
//         jsonData.ticketNumber = order.id;
//         jsonData.buyQuantity = order.units;

//         await create_user_activity(
//           `${orderObject.order_stock_name} BUY Order Executed.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           jsonData,
//           type,
//           1,
//           null,
//           res
//         );

//         const cashGain = await calculateCashGain(
//           brokerOrderDetails.executedUnits,
//           brokerOrderDetails.executedPrice
//         );

//         await create_user_activity(
//           `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );

//         const extraCashGenerated = 0;

//         await create_user_activity(
//           `Extra cash generated for initial order ${order.id} : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );

//         await updateOrdersTradeStatusParameters(
//           orderObject.order_id,
//           "CLOSED",
//           brokerOrderDetails.executedUnits,
//           cashGain,
//           "BUY",
//           brokerOrderDetails.executedPrice,
//           res
//         );

//         await updateOrdersTradePerformanceParameters(
//           orderObject.order_id,
//           null,
//           res
//         );
//         await updateOrdersTradeRelationParameters(
//           orderObject.order_id,
//           null,
//           orderObject.order_ladder_id,
//           null,
//           res
//         );

//         await updateOrderStatusParameters(
//           orderObject.order_id,
//           "CLOSED",
//           brokerOrderDetails.executedUnits,
//           cashGain,
//           brokerOrderDetails.executedPrice,
//           res
//         );
//         await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
//         await updateOrderPerformanceParameters(
//           orderObject.order_id,
//           null,
//           extraCashGenerated,
//           res
//         );

//         const createdTradeDetails = await createTrade(
//           orderObject.order_id,
//           cashGain,
//           0,
//           extraCashGenerated,
//           res
//         );

//         await create_user_activity(
//           `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Trade created",
//           2,
//           null,
//           res
//         );

//         const cashNeededForCurrentOrder =
//           await calculateCashNeededForCurrentOrder(
//             orderObject,
//             ladderDetails
//           );
//         await create_user_activity(
//           `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );
//         const cashNeededForPreviousOrder = ladderDetails.lad_cash_needed;
//         const differenceInPrevAndCurrentcashNeededOfALadder =
//           cashNeededForCurrentOrder - cashNeededForPreviousOrder;
//         if (createdTradeDetails.status == true) {
//           await updateLadderStatusParameters(
//             createdTradeDetails.data.trade_ladder_id,
//             cashGain,
//             createdTradeDetails.data.trade_execution_price,
//             createdTradeDetails.data.trade_total_units,
//             true,
//             orderObject.order_open_price,
//             cashNeededForCurrentOrder,
//             res
//           );
//           await updateLadderRelationParameters(
//             createdTradeDetails.data.trade_ladder_id,
//             createdTradeDetails.data.trade_id,
//             null,
//             res
//           );
//           await updateLadderPerformanceParameters(
//             orderObject.order_ladder_id,
//             extraCashGenerated,
//             null,
//             res
//           );

//           await updateLadderCalculatedParameters(
//             orderObject.order_ladder_id,
//             cashGain,
//             res
//           );

//           await updateOrdersTradeRelationParameters(
//             orderObject.order_id,
//             createdTradeDetails.data.trade_id,
//             null,
//             null,
//             res
//           );
//         }

//         await updateLadderRecentOrderAndPrevNextParameters(
//           orderObject.order_ladder_id,
//           orderObject.order_id
//         );

//         const checkTickerPositionExist = await dd_positions.findOne({ where: { postn_ticker_id: orderObject.order_ticker_id, postn_user_id: orderObject.order_user_id, postn_trading_mode: orderObject.order_trading_mode, postn_position_status: "OPEN", isDeletedPosition: false } })

//         const positionDetails = await createOrUpdatePosition(
//           cashGain,
//           brokerOrderDetails.executedUnits,
//           0,
//           extraCashGenerated,
//           orderObject,
//           cashGain,
//           res
//         );

//         if (checkTickerPositionExist) {
//           await updateLadderRelationParameters(orderObject.order_ladder_id, null, positionDetails.postn_id, res);
//           await updateOrdersTradeRelationParameters(orderObject.order_id, null, null, positionDetails.postn_id, res);
//           await updateOrderRelationParameters(orderObject.order_id, positionDetails.postn_id, res);
//         }

//         console.log("positionDetails_____", positionDetails)

//         await updateAccountPerformanceParameters(
//           orderObject,
//           0,
//           extraCashGenerated
//         );

//         await updateAccountCalculatedValuesParameters(
//           orderObject,
//           cashGain,
//           differenceInPrevAndCurrentcashNeededOfALadder
//         );

//         await updateCumulativeExtraCashGenerated(
//           orderObject.order_ladder_id,
//           orderObject.order_id,
//           userId,
//           res
//         );

//         if (createdTradeDetails.status == true) {
//           await updateTradeRelationParameters(
//             createdTradeDetails.data.trade_id,
//             positionDetails.postn_id,
//             res
//           );
//         }

//         const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
//           orderObject.order_ladder_id
//         );

//         await create_user_activity(
//           `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
//           order.userId,
//           ladderDetails.lad_id,
//           {},
//           "Fetch Details",
//           3,
//           null,
//           res
//         );

//         const ladderStepSize = await fetchLadderStepSize(
//           orderObject.order_ladder_id
//         );

//         await create_user_activity(
//           `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
//           order.userId,
//           ladderDetails.lad_id,
//           {},
//           "Fetch Details",
//           3,
//           null,
//           res
//         );

//         const dummyPricesAndQtyObject = await checkWithPrice(
//           convertToCurrency(price),
//           convertToUnits(orderObject.order_units),
//           null,
//           convertToCurrency(orderObject.order_open_price),
//           null,
//           convertToUnits(orderObject.order_units),
//           convertToCurrency(ladderStepSize),
//           convertToUnits(ladderDefaultBuySellQty)
//         );

//         const limitOrderBuyPrice = dummyPricesAndQtyObject[2];
//         const limitOrderBuyQty = dummyPricesAndQtyObject[3];
//         const limitOrderSellPrice = dummyPricesAndQtyObject[0];
//         const limitOrderSellQty = dummyPricesAndQtyObject[1];

//         await create_user_activity(
//           `Validating new limit orders: \nBuy Price: ${limitOrderBuyPrice} and Buy Quantity: ${limitOrderBuyQty}, \nSell Price: ${limitOrderSellPrice} and Sell Quantity: ${limitOrderSellQty}`,
//           order.userId,
//           ladderDetails.lad_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );

//         if (createdTradeDetails.status == true) {
//           const orderValidationDetails = await handleLimitOrdersValidations(
//             orderObject.order_id,
//             orderObject.order_user_id,
//             limitOrderBuyPrice,
//             limitOrderBuyQty,
//             limitOrderSellPrice,
//             limitOrderSellQty,
//             res
//           );

//           await handleLimitOrders(
//             orderObject.order_id,
//             orderObject.order_user_id,
//             createdTradeDetails.data.trade_id,
//             limitOrderBuyPrice,
//             limitOrderBuyQty,
//             limitOrderSellPrice,
//             limitOrderSellQty,
//             orderValidationDetails.tradesToSettle,
//             res
//           );
//         }
//       } else if (
//         isInitialBuy == false &&
//         brokerOrderDetails.status == "Executed" &&
//         brokerOrderDetails.orderType == "BUY"
//       ) {
//         console.log("BUY Order Executed.");
//         await scheduleCronJob(
//           userId,
//           orderObject.order_ladder_id,
//           res,
//           orderObject.order_id
//         );

//         let type = `BUY Trade Execute`;
//         let jsonData = {};

//         jsonData.trade_exe_price = convertToCurrency(
//           brokerOrderDetails.executedPrice
//         );
//         jsonData.ticketNumber = order.id;
//         jsonData.buyQuantity = order.units;

//         await create_user_activity(
//           `${orderObject.order_stock_name} BUY Order Executed.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           jsonData,
//           type,
//           1,
//           null,
//           res
//         );

//         type = `sellOrderClosed`;

//         const cashGain = await calculateCashGain(
//           brokerOrderDetails.executedUnits,
//           brokerOrderDetails.executedPrice
//         );

//         await create_user_activity(
//           `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );

//         const extraCashGenerated = await calculateExtraCashGenerated(
//           cashGain,
//           orderObject.order_id,
//           orderObject.order_ladder_id,
//           res
//         );

//         await create_user_activity(
//           `Extra cash generated for order ${order.id} : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );

//         await updateOrdersTradeStatusParameters(
//           orderObject.order_id,
//           "CLOSED",
//           brokerOrderDetails.executedUnits,
//           cashGain,
//           "BUY",
//           brokerOrderDetails.executedPrice,
//           res
//         );
//         await updateOrdersTradePerformanceParameters(
//           orderObject.order_id,
//           null,
//           res
//         );
//         await updateOrdersTradeRelationParameters(
//           orderObject.order_id,
//           null,
//           orderObject.order_ladder_id,
//           null,
//           res
//         );

//         await updateOrderStatusParameters(
//           orderObject.order_id,
//           "CLOSED",
//           brokerOrderDetails.executedUnits,
//           cashGain,
//           brokerOrderDetails.executedPrice,
//           res
//         );
//         await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
//         await updateOrderPerformanceParameters(
//           orderObject.order_id,
//           null,
//           extraCashGenerated,
//           res
//         );

//         console.log("Updating cumulative extra cash generated.");
//         await updateCumulativeExtraCashGenerated(
//           orderObject.order_ladder_id,
//           orderObject.order_id,
//           userId,
//           res
//         );

//         const createdTradeDetails = await createTrade(
//           orderObject.order_id,
//           cashGain,
//           0,
//           extraCashGenerated,
//           res
//         );

//         await create_user_activity(
//           `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Trade created",
//           2,
//           null,
//           res
//         );

//         const cashNeededForCurrentOrder =
//           await calculateCashNeededForCurrentOrder(
//             orderObject,
//             ladderDetails
//           );

//         await create_user_activity(
//           `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );
//         const cashNeededForPreviousOrder =
//           await calculateCashNeededForPreviousOrder(ladderDetails);
//         const differenceInPrevAndCurrentcashNeededOfALadder =
//           cashNeededForCurrentOrder - cashNeededForPreviousOrder;
//         if (createdTradeDetails.status == true) {
//           await updateLadderStatusParameters(
//             createdTradeDetails.data.trade_ladder_id,
//             cashGain,
//             createdTradeDetails.data.trade_execution_price,
//             createdTradeDetails.data.trade_total_units,
//             true,
//             orderObject.order_open_price,
//             cashNeededForCurrentOrder,
//             res
//           );

//           await updateLadderRelationParameters(
//             createdTradeDetails.data.trade_ladder_id,
//             createdTradeDetails.data.trade_id,
//             null,
//             res
//           );

//           await updateLadderPerformanceParameters(
//             orderObject.order_ladder_id,
//             extraCashGenerated,
//             null,
//             res
//           );

//           await updateLadderCalculatedParameters(
//             orderObject.order_ladder_id,
//             cashGain,
//             res
//           );

//           await updateOrdersTradeRelationParameters(
//             orderObject.order_id,
//             createdTradeDetails.data.trade_id,
//             null,
//             null,
//             res
//           );
//         }

//         await updateLadderRecentOrderAndPrevNextParameters(
//           orderObject.order_ladder_id,
//           orderObject.order_id
//         );

//         const positionDetails = await createOrUpdatePosition(
//           cashGain,
//           brokerOrderDetails.executedUnits,
//           0,
//           extraCashGenerated,
//           orderObject,
//           cashGain,
//           res
//         );

//         console.log("positionDetails", positionDetails)
//         await updateAccountPerformanceParameters(
//           orderObject,
//           0,
//           extraCashGenerated
//         );

//         await updateAccountCalculatedValuesParameters(
//           orderObject,
//           cashGain,
//           differenceInPrevAndCurrentcashNeededOfALadder
//         );
//         if (createdTradeDetails.status == true) {
//           console.log("positionDetails____", positionDetails);
//           await updateTradeRelationParameters(
//             createdTradeDetails.data.trade_id,
//             positionDetails.postn_id,
//             res
//           );
//         }

//         const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
//           orderObject.order_ladder_id
//         );

//         await create_user_activity(
//           `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
//           order.userId,
//           ladderDetails.lad_id,
//           {},
//           "Fetch Details",
//           3,
//           null,
//           res
//         );

//         const ladderStepSize = await fetchLadderStepSize(
//           orderObject.order_ladder_id
//         );

//         await create_user_activity(
//           `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
//           order.userId,
//           ladderDetails.lad_id,
//           {},
//           "Fetch Details",
//           3,
//           null,
//           res
//         );

//         const ladderQuantity = await fetchLadderQuantity(
//           orderObject.order_ladder_id
//         );

//         await create_user_activity(
//           `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
//           order.userId,
//           ladderDetails.lad_id,
//           {},
//           "Fetch Details",
//           3,
//           null,
//           res
//         );

//         const tickerActualPrice =
//           await getSimulatedCurrentPriceWithTickerAndTickerId(
//             orderObject.order_ticker_id,
//             orderObject.order_user_id
//           );
//         const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
//           orderObject.order_ladder_id,
//           orderObject.order_id,
//           "BUY",
//           res
//         );

//         const orderToCancel = await dd_orders.findOne({
//           where: {
//             previous_ladder_order_id:
//               orderObject.previous_ladder_order_id,
//             order_status: "OPEN",
//             order_id: { [Op.ne]: orderObject.order_id }
//           },
//           attributes: ["order_id", "order_stock_name", "broker_order_id", "broker_uid"],
//           raw: true,
//         });

//         if (orderToCancel) {
//           await create_user_activity(
//             `Order to cancel is ${orderToCancel.order_id}.`,
//             userId,
//             ladderDetails.lad_id,
//             {},
//             "Calculate Details",
//             2,
//             null,
//             res
//           );

//           await cancelRealOrder(orderObject.order_user_id, orderToCancel);
//           type = `sellOrderClosed`;
//           await create_user_activity(
//             `${orderToCancel.order_stock_name} Sell Order Closed. ${orderToCancel.order_id}`,
//             order.userId,
//             brokerOrderDetails.order_ladder_id,
//             jsonData,
//             type,
//             1,
//             null,
//             res
//           );
//         }

//         let price = null;
//         if (tradingMode == "SIMULATION-PAPER") {
//           price = tickerActualPrice[0].us_simulated_price;
//         } else if (tradingMode == "REALTIME-PAPER") {
//           price = tickerActualPrice[0].us_ltp_provided_by_broker;
//         } else if (tradingMode == "REAL") {
//           price = tickerActualPrice[0].us_ltp_provided_by_broker;
//         }
//         const result = await checkWithPrice(
//           convertToCurrency(price),
//           ladderQuantity,
//           ladderOpenOrderDetails.sellPrice,
//           ladderOpenOrderDetails.buyPrice,
//           Math.abs(ladderOpenOrderDetails.sellQty),
//           ladderOpenOrderDetails.buyQty,
//           ladderStepSize,
//           ladderDefaultBuySellQty
//         );
//         console.log("Price check result:", result);
//         await create_user_activity(
//           `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
//           userId,
//           ladderDetails.lad_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );


//         console.log("here is the result", result);
//         if (createdTradeDetails.status == true) {
//           if (result[4] == true) {
//             const limitOrderBuyPrice = result[2];
//             const limitOrderBuyQty = result[3];
//             const limitOrderSellPrice = result[0];
//             const limitOrderSellQty = result[1];

//             const orderValidationDetails = await handleLimitOrdersValidations(
//               orderObject.order_id,
//               orderObject.order_user_id,
//               limitOrderBuyPrice,
//               limitOrderBuyQty,
//               limitOrderSellPrice,
//               limitOrderSellQty,
//               res
//             );
//             console.log("Order Validation Details:", orderValidationDetails);

//             // fetch other cancel order using previous orderId

//             const orderListCreated = await handleLimitOrders(
//               orderObject.order_id,
//               orderObject.order_user_id,
//               createdTradeDetails.data.trade_id,
//               limitOrderBuyPrice,
//               limitOrderBuyQty,
//               limitOrderSellPrice,
//               limitOrderSellQty,
//               orderValidationDetails.tradesToSettle,
//               res
//             );
//             console.log("Order List Created:", orderListCreated);

//             // const orderRejectedList = await executeOrderForSimulation(
//             //   orderListCreated,
//             //   false,
//             //   res,
//             //   userId,
//             //   tradingMode,
//             //   true
//             // );
//             // console.log("Order List Created:", orderListCreated);
//             // console.log("recursion", recursion);
//             // console.log(
//             //   "here is the orderRejectedList ",
//             //   orderRejectedList,
//             //   !recursion && orderRejectedList.rejectedOrdersList.length == 1
//             // );
//           }
//         }
//       } else if (
//         isInitialBuy == false &&
//         brokerOrderDetails.status == "Executed" &&
//         brokerOrderDetails.orderType == "SELL"
//       ) {
//         await scheduleCronJob(
//           userId,
//           orderObject.order_ladder_id,
//           res,
//           orderObject.order_id
//         );

//         const trade = await dd_trades.findOne({
//           where: {
//             trade_ladder_id: orderObject.order_ladder_id,
//             trade_status: "UNSETTLED",
//           },
//           order: [["createdAt", "DESC"]],
//           raw: true,
//         });

//         const purchasePrice = trade.trade_execution_price;

//         let type = `SELL Trade Execute`;
//         let jsonData = {};

//         jsonData.trade_exe_price = convertToCurrency(
//           brokerOrderDetails.executedPrice
//         );
//         jsonData.ticketNumber = order.id;
//         jsonData.sellQuantity = order.units;
//         jsonData.profit = convertToCurrency((
//           -order.units *
//           (convertToCurrency(brokerOrderDetails.executedPrice) -
//             convertToCurrency(purchasePrice))
//         ).toFixed(2));

//         await create_user_activity(
//           `${orderObject.order_stock_name} Sell Order Executed.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           jsonData,
//           type,
//           1,
//           null,
//           res
//         );

//         console.log("at line number 3580");
//         const cashGain = await calculateCashGain(
//           brokerOrderDetails.executedUnits,
//           brokerOrderDetails.executedPrice
//         );

//         await create_user_activity(
//           `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );

//         const extraCashGenerated = await calculateExtraCashGenerated(
//           cashGain,
//           orderObject.order_id,
//           orderObject.order_ladder_id,
//           res
//         );

//         await create_user_activity(
//           `Extra cash generated for order ${order.id} : ${extraCashGenerated}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );

//         const { totalRealizedProfit, totalUnsoldStockCashGain } =
//           await calculateRealizedProfitAndUnsoldStocksCashGain(
//             brokerOrderDetails.executedUnits,
//             brokerOrderDetails.executedPrice,
//             orderObject.order_ladder_id,
//             extraCashGenerated,
//             res
//           );
//         console.log("at line number 3600");
//         await updateOrderTradesParameters(
//           orderObject.order_id,
//           brokerOrderDetails.executedUnits,
//           brokerOrderDetails.executedPrice
//         );

//         console.log("realizedProfit", totalRealizedProfit);

//         await updateOrdersTradePerformanceParameters(
//           orderObject.order_id,
//           totalRealizedProfit,
//           res
//         );
//         await updateOrdersTradeRelationParameters(
//           orderObject.order_id,
//           null,
//           orderObject.order_ladder_id,
//           null,
//           res
//         );

//         await updateOrderStatusParameters(
//           orderObject.order_id,
//           "CLOSED",
//           brokerOrderDetails.executedUnits,
//           cashGain,
//           brokerOrderDetails.executedPrice,
//           res
//         );
//         await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
//         await updateOrderPerformanceParameters(
//           orderObject.order_id,
//           totalRealizedProfit,
//           extraCashGenerated,
//           res
//         );

//         const previousTradeId = await findPreviousTradeId(
//           orderObject.order_ladder_id,
//           orderObject.order_user_id,
//           res
//         );

//         const cashNeededForCurrentOrder =
//           await calculateCashNeededForCurrentOrder(
//             orderObject,
//             ladderDetails
//           );

//         await create_user_activity(
//           `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
//           order.userId,
//           brokerOrderDetails.order_ladder_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );
//         const cashNeededForPreviousOrder =
//           await calculateCashNeededForPreviousOrder(ladderDetails);
//         const differenceInPrevAndCurrentcashNeededOfALadder =
//           cashNeededForCurrentOrder - cashNeededForPreviousOrder;
//         console.log("at line number 3650");
//         await updateLadderStatusParameters(
//           orderObject.order_ladder_id,
//           cashGain,
//           brokerOrderDetails.executedPrice,
//           orderObject.order_units,
//           true,
//           orderObject.order_open_price,
//           cashNeededForCurrentOrder,
//           res
//         );
//         console.log("at line number 3661");
//         await updateLadderRelationParameters(
//           orderObject.order_ladder_id,
//           previousTradeId,
//           null,
//           res
//         );
//         console.log("at line number 3668");
//         await updateLadderPerformanceParameters(
//           orderObject.order_ladder_id,
//           extraCashGenerated,
//           totalRealizedProfit,
//           res
//         );
//         console.log("at line number 3675");
//         await updateLadderCalculatedParameters(
//           orderObject.order_ladder_id,
//           totalUnsoldStockCashGain,
//           res
//         );
//         console.log("at line number 3681");
//         await updateOrdersTradeRelationParameters(
//           orderObject.order_id,
//           previousTradeId,
//           null,
//           null,
//           res
//         );
//         console.log("at line number 3689");
//         await updateLadderRecentOrderAndPrevNextParameters(
//           orderObject.order_ladder_id,
//           orderObject.order_id
//         );
//         console.log("at line number 3694");
//         const positionDetails = await createOrUpdatePosition(
//           cashGain,
//           brokerOrderDetails.executedUnits,
//           totalRealizedProfit,
//           extraCashGenerated,
//           orderObject,
//           totalUnsoldStockCashGain,
//           res
//         );
//         console.log("at line number 3704");
//         await updateAccountPerformanceParameters(
//           orderObject,
//           totalRealizedProfit,
//           extraCashGenerated
//         );
//         console.log("at line number 3710");
//         await updateAccountCalculatedValuesParameters(
//           orderObject,
//           totalUnsoldStockCashGain,
//           differenceInPrevAndCurrentcashNeededOfALadder
//         );
//         console.log("at line number 3716");
//         await updateTradeRelationParameters(
//           previousTradeId,
//           positionDetails.postn_id,
//           res
//         );
//         console.log("at line number 3722");
//         let ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
//           orderObject.order_ladder_id
//         );

//         await create_user_activity(
//           `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
//           order.userId,
//           ladderDetails.lad_id,
//           {},
//           "Fetch Details",
//           3,
//           null,
//           res
//         );

//         const ladderStepSize = await fetchLadderStepSize(
//           orderObject.order_ladder_id
//         );

//         await create_user_activity(
//           `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
//           order.userId,
//           ladderDetails.lad_id,
//           {},
//           "Fetch Details",
//           3,
//           null,
//           res
//         );

//         const ladderQuantity = await fetchLadderQuantity(
//           orderObject.order_ladder_id
//         );

//         await create_user_activity(
//           `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
//           order.userId,
//           ladderDetails.lad_id,
//           {},
//           "Fetch Details",
//           3,
//           null,
//           res
//         );

//         const tickerActualPrice =
//           await getSimulatedCurrentPriceWithTickerAndTickerId(
//             orderObject.order_ticker_id,
//             orderObject.order_user_id
//           );
//         const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
//           orderObject.order_ladder_id,
//           orderObject.order_id,
//           "SELL",
//           res
//         );

//         const orderToCancel = await dd_orders.findOne({
//           where: {
//             previous_ladder_order_id: orderObject.previous_ladder_order_id,
//             order_status: "OPEN",
//             order_id: { [Op.ne]: orderObject.order_id }
//           },
//           attributes: ["order_id", "order_stock_name"],
//           raw: true,
//         });

//         if (orderToCancel) {
//           await create_user_activity(
//             `Order to cancel is ${orderToCancel.order_id}.`,
//             userId,
//             ladderDetails.lad_id,
//             {},
//             "Calculate Details",
//             2,
//             null,
//             res
//           );
//           await cancelRealOrder(orderObject.order_user_id, orderToCancel);

//           type = `buyOrderClosed`;
//           await create_user_activity(
//             `${orderToCancel.order_stock_name} Buy Order Closed. ${orderToCancel.order_id}`,
//             order.userId,
//             brokerOrderDetails.order_ladder_id,
//             jsonData,
//             type,
//             1,
//             null,
//             res
//           );
//         }

//         await updateOrderPerformanceParameters(
//           orderObject.order_id,
//           totalRealizedProfit,
//           extraCashGenerated,
//           res
//         );

//         console.log("at line number 3743");
//         const result = await checkWithPrice(
//           convertToCurrency(tickerActualPrice[0].us_simulated_price),
//           ladderQuantity,
//           ladderOpenOrderDetails.sellPrice,
//           ladderOpenOrderDetails.buyPrice,
//           Math.abs(ladderOpenOrderDetails.sellQty),
//           ladderOpenOrderDetails.buyQty,
//           ladderStepSize,
//           ladderDefaultBuySellQty
//         );
//         await create_user_activity(
//           `Validating new limit order: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
//           userId,
//           ladderDetails.lad_id,
//           {},
//           "Calculate Details",
//           2,
//           null,
//           res
//         );
//         console.log("at line number 3754");
//         await updateCumulativeExtraCashGenerated(
//           orderObject.order_ladder_id,
//           orderObject.order_id,
//           userId,
//           res
//         );
//         console.log("at line number 3760");
//         if (result[4] == true) {
//           const limitOrderBuyPrice = result[2];
//           let limitOrderBuyQty = result[3];
//           const limitOrderSellPrice = result[0];
//           let limitOrderSellQty = result[1];

//           if (
//             ladderQuantity <= ladderDefaultBuySellQty &&
//             ladderQuantity != 0
//           ) {
//             limitOrderSellQty = ladderQuantity;
//             limitOrderBuyQty = ladderDefaultBuySellQty;
//           }
//           console.log("at line number 3774");
//           const orderValidationDetails = await handleLimitOrdersValidations(
//             orderObject.order_id,
//             orderObject.order_user_id,
//             limitOrderBuyPrice,
//             limitOrderBuyQty,
//             limitOrderSellPrice,
//             limitOrderSellQty,
//             res
//           );
//           console.log("at line number 3784", orderValidationDetails);

//           const orderListCreated = await handleLimitOrders(
//             orderObject.order_id,
//             orderObject.order_user_id,
//             previousTradeId,
//             limitOrderBuyPrice,
//             limitOrderBuyQty,
//             limitOrderSellPrice,
//             limitOrderSellQty,
//             orderValidationDetails.tradesToSettle,
//             res
//           );

//           // let orderRejectedList;
//           // if (orderListCreated.length > 0) {
//           //   orderRejectedList = await executeOrderForSimulation(
//           //     orderListCreated,
//           //     false,
//           //     res,
//           //     userId,
//           //     tradingMode,
//           //     true
//           //   );
//           // }

//         }
//       }
//     } else {
//       // await create_user_activity(
//       //   `Checking if ${orderObject.order_type
//       //   } order is executable. \nIs market price (${convertToCurrency(
//       //     price
//       //   ).toFixed(2)}) has reached to ${orderObject.order_type} order ${orderObject.order_id
//       //   } price (${convertToCurrency(orderObject.order_open_price).toFixed(
//       //     2
//       //   )}).`,
//       //   userId,
//       //   ladderDetails.lad_id,
//       //   {},
//       //   "Calculate Details",
//       //   2,
//       //   null,
//       //   res
//       // );

//       // const brokerOrderDetails = await simulatedBroker(order);

//       // if (brokerOrderDetails.status == "Rejected") {
//       //   await create_user_activity(
//       //     `${orderObject.order_type} order ${orderObject.order_id
//       //     } is not executed. Because market price (${convertToCurrency(
//       //       price
//       //     ).toFixed(2)}) ${orderObject.order_type == "BUY"
//       //       ? "is not smaller than or equal"
//       //       : "is not greater than or equal"
//       //     } to ${orderObject.order_type} price (${convertToCurrency(
//       //       orderObject.order_open_price
//       //     ).toFixed(2)}).`,
//       //     userId,
//       //     ladderDetails.lad_id,
//       //     {},
//       //     "Calculate Details",
//       //     2,
//       //     null,
//       //     res
//       //   );
//       // }

//       const buyOrder = await dd_orders.findOne({
//         where: {
//           order_type: "BUY",
//           previous_ladder_order_id: orderObject.previous_ladder_order_id,
//           order_status: "OPEN",
//           order_id: { [Op.ne]: orderObject.order_id },
//         },
//         attributes: ["order_id"],
//         raw: true,
//       });

//       if (buyOrder) {
//         if (
//           isInitialBuy == false &&
//           brokerOrderDetails.status == "Executed" &&
//           brokerOrderDetails.orderType == "SELL"
//         ) {
//           let type = `SELL Trade Execute`;
//           let jsonData = {};

//           const trade = await dd_trades.findOne({
//             where: {
//               trade_ladder_id: orderObject.order_ladder_id,
//               trade_status: "UNSETTLED",
//             },
//             order: [["createdAt", "DESC"]],
//             raw: true,
//           });

//           const purchasePrice = trade.trade_execution_price;

//           jsonData.trade_exe_price = convertToCurrency(
//             brokerOrderDetails.executedPrice
//           );
//           jsonData.ticketNumber = order.id;
//           jsonData.sellQuantity = order.units;
//           jsonData.profit = convertToCurrency(
//             (
//               -order.units *
//               (convertToCurrency(brokerOrderDetails.executedPrice) -
//                 convertToCurrency(purchasePrice))
//             ).toFixed(2)
//           );
//           jsonData.level = 1;

//           await create_user_activity(
//             `${orderObject.order_stock_name} Sell Order Executed.`,
//             order.userId,
//             brokerOrderDetails.order_ladder_id,
//             jsonData,
//             type,
//             res
//           );

//           const cashGain = await calculateCashGain(
//             brokerOrderDetails.executedUnits,
//             brokerOrderDetails.executedPrice
//           );

//           await create_user_activity(
//             `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
//             order.userId,
//             brokerOrderDetails.order_ladder_id,
//             {},
//             "Calculate Details",
//             2,
//             null,
//             res
//           );
//           const extraCashGenerated = await calculateExtraCashGenerated(
//             cashGain,
//             orderObject.order_id,
//             orderObject.order_ladder_id,
//             res
//           );

//           const { totalRealizedProfit, totalUnsoldStockCashGain } =
//             await calculateRealizedProfitAndUnsoldStocksCashGain(
//               brokerOrderDetails.executedUnits,
//               brokerOrderDetails.executedPrice,
//               orderObject.order_ladder_id,
//               extraCashGenerated,
//               res
//             );

//           await updateOrderTradesParameters(
//             orderObject.order_id,
//             brokerOrderDetails.executedUnits,
//             brokerOrderDetails.executedPrice
//           );

//           await updateOrdersTradePerformanceParameters(
//             orderObject.order_id,
//             totalRealizedProfit,
//             res
//           );
//           await updateOrdersTradeRelationParameters(
//             orderObject.order_id,
//             null,
//             orderObject.order_ladder_id,
//             null,
//             res
//           );

//           await updateOrderStatusParameters(
//             orderObject.order_id,
//             "CLOSED",
//             brokerOrderDetails.executedUnits,
//             cashGain,
//             brokerOrderDetails.executedPrice,
//             res
//           );
//           await updateNumberOfTradesCountOfLadder(
//             orderObject.order_ladder_id
//           );
//           await updateOrderPerformanceParameters(
//             orderObject.order_id,
//             totalRealizedProfit,
//             extraCashGenerated,
//             res
//           );

//           const previousTradeId = await findPreviousTradeId(
//             orderObject.order_ladder_id,
//             orderObject.order_user_id,
//             res
//           );

//           const cashNeededForCurrentOrder =
//             await calculateCashNeededForCurrentOrder(
//               orderObject,
//               ladderDetails
//             );

//           await create_user_activity(
//             `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
//             order.userId,
//             brokerOrderDetails.order_ladder_id,
//             {},
//             "Calculate Details",
//             2,
//             null,
//             res
//           );
//           const cashNeededForPreviousOrder =
//             await calculateCashNeededForPreviousOrder(ladderDetails);
//           const differenceInPrevAndCurrentcashNeededOfALadder =
//             cashNeededForCurrentOrder - cashNeededForPreviousOrder;
//           await updateLadderStatusParameters(
//             orderObject.order_ladder_id,
//             cashGain,
//             orderObject.order_execution_price,
//             orderObject.order_units,
//             true,
//             orderObject.order_open_price,
//             cashNeededForCurrentOrder,
//             res
//           );
//           await updateLadderRelationParameters(
//             orderObject.order_ladder_id,
//             previousTradeId,
//             null,
//             res
//           );

//           await updateLadderPerformanceParameters(
//             orderObject.order_ladder_id,
//             extraCashGenerated,
//             totalRealizedProfit,
//             res
//           );

//           await updateLadderCalculatedParameters(
//             orderObject.order_ladder_id,
//             totalUnsoldStockCashGain,
//             res
//           );

//           await updateOrdersTradeRelationParameters(
//             orderObject.order_id,
//             previousTradeId,
//             null,
//             null,
//             res
//           );

//           await updateLadderRecentOrderAndPrevNextParameters(
//             orderObject.order_ladder_id,
//             orderObject.order_id
//           );

//           const positionDetails = await createOrUpdatePosition(
//             cashGain,
//             brokerOrderDetails.executedUnits,
//             totalRealizedProfit,
//             extraCashGenerated,
//             orderObject,
//             totalUnsoldStockCashGain,
//             res
//           );

//           await updateAccountPerformanceParameters(
//             orderObject,
//             totalRealizedProfit,
//             extraCashGenerated
//           );

//           await updateAccountCalculatedValuesParameters(
//             orderObject,
//             totalUnsoldStockCashGain,
//             differenceInPrevAndCurrentcashNeededOfALadder
//           );

//           await updateTradeRelationParameters(
//             previousTradeId,
//             positionDetails.postn_id,
//             res
//           );

//           const orderToCancel = await dd_orders.findOne({
//             where: {
//               previous_ladder_order_id: orderObject.previous_ladder_order_id,
//               order_status: "OPEN",
//               order_id: { [Op.ne]: orderObject.order_id },
//             },
//             attributes: ["order_id", "order_stock_name"],
//             raw: true,
//           });

//           if (orderToCancel) {
//             await create_user_activity(
//               `Order to cancel is ${orderToCancel.order_id}.`,
//               userId,
//               2707,
//               {},
//               "Calculate Details",
//               2,
//               null,
//               res
//             );
//             await cancelRealOrder(orderObject.order_user_id, orderToCancel);

//             type = `buyOrderClosed`;
//             await create_user_activity(
//               `${orderObject.order_stock_name} Buy Order Closed. ${orderToCancel.order_id}`,
//               order.userId,
//               brokerOrderDetails.order_ladder_id,
//               jsonData,
//               type,
//               1,
//               null,
//               res
//             );
//           }

//           await updateCumulativeExtraCashGenerated(
//             orderObject.order_ladder_id,
//             orderObject.order_id,
//             userId,
//             res
//           );
//         }

//         if (ladderDetails.continue_trading_after_hitting_target_price == 1) {
//           const currentPrice =
//             convertToCurrency(ladderDetails.lad_target_price) -
//             convertToCurrency(ladderDetails.lad_step_size);

//           console.log("here is the sellOrder", orderObject);
//           let buyOrderObject = {
//             order_type: "BUY",
//             order_status: "OPEN",
//             order_ladder_name: orderObject.order_ladder_name,
//             order_user_id: orderObject.order_user_id,
//             order_position_id: orderObject.order_position_id,
//             order_ladder_id: orderObject.order_ladder_id,
//             order_automated: 1,
//             order_open_price: currentPrice,
//             order_trading_mode: orderObject.order_trading_mode,
//             order_units: ladderDetails.lad_default_buy_sell_quantity,
//             order_closed_units: 0,
//             order_cash_gain: 0,
//             order_realized_profit: 0,
//             order_exchange: orderObject.order_exchange,
//             order_ticker_id: orderObject.order_ticker_id,
//             order_stock_name: orderObject.order_stock_name,
//             previous_ladder_order_id: orderObject.order_id,
//           };

//           const buyOrderDetails = await createRealTradingOrder(
//             buyOrderObject,
//           );

//           type = `Open Order`;
//           jsonData = {};
//           jsonData.buy_entry = convertToCurrency(currentPrice);
//           jsonData.buyQuantity = convertToUnits(
//             ladderDetails.lad_default_buy_sell_quantity
//           );

//           await create_user_activity(
//             `${buyOrderObject.order_stock_name} Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
//             buyOrderObject.order_user_id,
//             buyOrderObject.order_ladder_id,
//             jsonData,
//             type,
//             1,
//             null,
//             res
//           );

//         } else {
//           await dd_ladders_implementation.update(
//             { lad_status: "INACTIVE" },
//             { where: { lad_user_id: orderObject.order_user_id } }
//           );
//         }
//       }
//     }

//   } catch (error) {
//     throw error;
//   }
// }

const fetchAllOpenOrder = async (userId, tradingMode, tickerId) => {
  try {
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        order_trading_mode: tradingMode,
        isDeletedOrders: false,
      },
      raw: true,
    });
    return { orderList: orderList };
  } catch (error) {
    throw error;
    // errorResponse(res, 500);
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
        [Op.or]: [
          { order_follow_up: "Buy&Sell" },
          { order_follow_up: "reduce_trade_no_follow_up" },
          { order_follow_up: "replicate_trade_no_follow_up" },
          // { order_follow_up: "PARTIAL_NO_FOLLOW_UP" },
        ],
      },
      raw: true,
    });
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
        attributes: ["order_open_price", "order_units"],
        raw: true,
      });

      let sellOrderDetails = await dd_orders.findOne({
        attributes: ["order_open_price", "order_units"],
        where: {
          order_status: "OPEN",
          order_ladder_id: ladderId,
          order_type: "SELL",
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
        sellOrderDetails = {
          order_open_price:
            convertToCurrency(buyOrderDetails.order_open_price) +
            convertToCurrency(ladderDetails.lad_step_size),
          order_units: -buyOrderDetails.order_units,
        };
      }

      return {
        buyPrice: convertToCurrency(buyOrderDetails.order_open_price),
        buyQty: convertToUnits(buyOrderDetails.order_units),
        sellPrice: convertToCurrency(sellOrderDetails.order_open_price),
        sellQty: convertToUnits(sellOrderDetails.order_units),
      };
    } else {
      const buyOrderDetails = await dd_orders.findOne({
        attributes: ["order_open_price", "order_units"],
        where: {
          order_status: "OPEN",
          order_ladder_id: ladderId,
          order_type: "BUY",
        },
        raw: true,
      });

      const sellOrderDetails = await dd_orders.findByPk(orderId, {
        attributes: ["order_open_price", "order_units"],
        raw: true,
      });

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

module.exports = {
  executeOrderForSimulation,
  fetchAllOpenOrder,
  updateOrderStatusParameters,
  updateOrderPerformanceParameters,
  createOrder,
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
  executeDeleteLadderSellOrderForRealTrading
  // createRealTradingOrder,
  // executeOrderForRealTrading
};
