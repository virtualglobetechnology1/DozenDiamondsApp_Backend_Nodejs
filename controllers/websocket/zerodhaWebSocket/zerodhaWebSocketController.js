const Queue = require("bull");
const { realOrderQueue } = require("../../../checkQueue");
const { dd_orders } = require("../../../models/order/orderModel");
const { zerodhaIndividualOrderStatus } = require("../../brokerApis/zerodha/zerodhaMethod");
const { fetchOrderDetailsByBrokerOrderId, fetchLadderDetails } = require("../angelOneWebSocket/brokerWebSocketMethods");
const { convertToUnits } = require("../../reuse/conversion");
const { createRealTradingOrder } = require("../angelOneWebSocket/brokerWebSocketService");
const { dd_trades } = require("../../../models/trade/tradeModels");
const TradingService = require("../../../broker/tradingService");
const { create_user_activity } = require("../../activity/activityMethods");
const { createOrderTrades, updateOrderTrades } = require("../../orderTrade/orderTradeMethods");
const { dd_orders_trades } = require("../../../models/ordersTrades/ordersTradesModel");
const { BrokerInterface } = require("../../../broker/broker");
const { closeWebSocketConnection } = require("../angelOneWebSocket/brokerWebSocketController");





const zerodhaWebSocketOrderStatus = async (user_id) => {
    try {
        console.log(user_id, "user_id")
        if (!user_id) {
            console.log("userId not found.......");
            return;
        }

        console.log("realOrderQueue",realOrderQueue)

        realOrderQueue.process(async (job) => {
            try {
                console.log("here is the job", job);
                const { order_id } = job.data;
                console.log(`✅ Executing real order for: ${order_id}`);

                const orderDetails = await dd_orders.findOne({
                    where: {
                        order_id: order_id,
                        order_user_id: user_id
                    },
                    raw: true
                })

                console.log("orderDetails", orderDetails)

                const orderStatusResponse = await zerodhaIndividualOrderStatus(
                    orderDetails.order_broker_id,
                    user_id,
                );

                console.log("orderStatusResponse", orderStatusResponse)

                await handleUpstoxOrderStatus(
                    orderStatusResponse?.status,
                    orderStatusResponse,
                    user_id
                )

            } catch (error) {
                console.error("Error in realOrderQueue job:", error);
            }
        })
    } catch (error) {
        throw error;
    }
}

const handleZerodhaOrderStatus = async (orderStatus, response, user_id) => {
    try {
      console.log(orderStatus,"orderStatus")
        const brokerOrderId = response?.order_id;

        console.log("brokerOrderId59", brokerOrderId)
        const brokerInterface = new BrokerInterface();
        const orderObject = await brokerInterface.fetchOrderDetailsByBrokerOrderId(brokerOrderId);
        console.log("orderObject61", orderObject)
        const ladderDetails = await fetchLadderDetails(orderObject?.order_ladder_id);
        console.log(ladderDetails, "ladderDetails84")

        switch (orderStatus) {
            case "OPEN":
            case "PENDING":
                console.log("Order is pending:", response);
                await handlePartialFilledOrder(orderObject, ladderDetails, response, user_id);
                break;
            case "CANCELLED":
                console.log("Order is cancelled (Zerodha):", response);
                await handleCancelOrdersByBroker(orderObject);
                break;
            case "REJECTED":
                console.log("Order is rejected (Zerodha):", response);
                await handleRejectedOrder(orderObject, ladderDetails, response, user_id);
                break;
            case "COMPLETE":
                console.log("Order fully executed (Zerodha):", orderObject, ladderDetails);
                await handleZerodhaCompletedOrder(orderObject, ladderDetails, "socket",user_id);
                break;

            default:
                console.log("Unhandled order status (Zerodha):", response.status, response);
                break;
        }
    } catch (error) {
        throw error;
    }
}

const handlePartialFilledOrder = async (orderObject, ladderDetails, response, userId) => {
    
    try {
        console.log("orderObject__handlePartialFilledOrder", orderObject);
        const orderUnits = convertToUnits(orderObject.order_units);
        if (orderObject && orderObject.order_user_id == userId) {// order already exist
            const totalOfFilledAndUnfilledShares = convertToUnits(response?.orderData?.filledshares) + convertToUnits(response?.orderData?.unfilledshares)
            const alreadyFilledShares = Math.abs(orderUnits) - totalOfFilledAndUnfilledShares;
            const closeUnits = alreadyFilledShares + convertToUnits(response?.orderData?.filledshares);
            const executedUnits = closeUnits;
            const unfilledUnits = Math.abs(orderUnits) - Math.abs(executedUnits);

            const ladderStepSize = convertToCurrency(ladderDetails.lad_step_size);
            const ladderOrderSize = convertToCurrency(ladderDetails.lad_default_buy_sell_quantity);
            if (orderObject && orderObject.order_user_id == userId && Math.abs(orderUnits) !== unfilledUnits) {
                // check order type e.g sell order
                if (orderObject.order_type == "SELL") {
                    // check corresponding order if it's unit equal to order size then cancel buy order and create order at sellOrder price - stepsize
                    const correspondingBuyOrder = await dd_orders.findOne({
                        where: {
                            order_type: "BUY",
                            order_status: "OPEN",
                            order_ladder_id: orderObject.order_ladder_id,
                            isDeletedOrders: false,
                            previous_ladder_order_id: orderObject.previous_ladder_order_id,
                            order_follow_up: "Buy&Sell"
                        },
                        raw: true
                    });

                    console.log("correspondingBuyOrder", correspondingBuyOrder);

                    if (correspondingBuyOrder) {
                        if (Math.abs(convertToUnits(correspondingBuyOrder.order_units)) == convertToUnits(ladderOrderSize)) {
                            try {
                                if (correspondingBuyOrder.broker_gtt_id) {
                                    await cancelGTTRealOrder(correspondingBuyOrder);
                                } else {
                                    await cancelRealOrder(correspondingBuyOrder);
                                }

                                const buyOrderObject = {
                                    order_type: "BUY",
                                    order_status: "OPEN",
                                    order_ladder_name: correspondingBuyOrder.order_ladder_name,
                                    order_user_id: correspondingBuyOrder.order_user_id,
                                    order_position_id: correspondingBuyOrder.order_position_id,
                                    order_ladder_id: correspondingBuyOrder.order_ladder_id,
                                    order_automated: 1,
                                    order_open_price: convertToCurrency(correspondingBuyOrder.order_open_price) + ladderStepSize,
                                    order_trading_mode: correspondingBuyOrder.order_trading_mode,
                                    order_units: convertToUnits(executedUnits),
                                    order_closed_units: correspondingBuyOrder.order_closed_units,
                                    order_cash_gain: 0,
                                    order_realized_profit: 0,
                                    order_exchange: correspondingBuyOrder.order_exchange,
                                    order_ticker_id: correspondingBuyOrder.order_ticker_id,
                                    order_stock_name: correspondingBuyOrder.order_stock_name,
                                    previous_ladder_order_id: correspondingBuyOrder.previous_ladder_order_id,
                                    cumulative_executed_orders:
                                        correspondingBuyOrder?.cumulative_executed_orders + 1 || 0,
                                    order_settled_trade_units: 0,
                                    order_unsettled_trade_units: 0,
                                    order_lad_unsold_stocks_cash_gain: 0.0,
                                };

                                const createOrderList = await createRealTradingOrder(buyOrderObject);
                                const previousTrade = await dd_trades.findOne({
                                    attributes: ["trade_id"],
                                    where: {
                                        trade_user_id: correspondingBuyOrder.order_user_id,
                                        trade_ladder_id: ladderDetails.lad_id,
                                        trade_status: "UNSETTLED",
                                        trade_type: "BUY",
                                    },
                                    raw: true,
                                    order: [["trade_id", "DESC"]],
                                });

                                await createBuyOrderTradeRelation(
                                    createOrderList,
                                    ladderDetails,
                                    previousTrade.trade_id,
                                );

                                // after this modify sell order close units in database
                                await dd_orders.update(
                                    { order_closed_units: -convertToUnits(executedUnits) },
                                    { where: { order_id: orderObject.order_id } }
                                )
                            } catch (error) {
                                console.log("error in handlePartialFilledOrder", error);
                            }
                        }
                        else if (Math.abs(convertToUnits(correspondingBuyOrder.order_units)) < convertToUnits(ladderOrderSize)) {
                            try {
                                // modify buy order
                                const user = { broker: "Zerodha", userId: correspondingBuyOrder.order_user_id };
                                const tradingService = new TradingService(user);
                                correspondingBuyOrder.order_units = executedUnits;

                                let modifyResponse = {};
                                if (correspondingBuyOrder.broker_gtt_id) {
                                    modifyResponse = await tradingService.modifyGttOrder(correspondingBuyOrder);
                                } else {
                                    modifyResponse = await tradingService.modifyOrder(correspondingBuyOrder);
                                }

                                if (modifyResponse?.status == true) {
                                    await dd_orders.update(
                                        { order_units: executedUnits },
                                        { where: { order_id: correspondingBuyOrder.order_id } }
                                    )
                                }

                                // update order trades
                                const updateOrderTradeObject = {
                                    ot_order_units: executedUnits,
                                    ot_trade_order_units: executedUnits,
                                }

                                await updateBuyOrderTradeRelation(
                                    updateOrderTradeObject,
                                    correspondingBuyOrder
                                );

                                // after this modify sell order close units in database
                                await dd_orders.update(
                                    { order_closed_units: -convertToUnits(executedUnits) },
                                    { where: { order_id: orderObject.order_id } }
                                )
                            } catch (error) {
                                console.log("error in handle handlePartialFilledOrder", error);
                            }
                        }
                    }
                }
                else if (orderObject.order_type == "BUY") {
                    const correspondingSellOrder = await dd_orders.findOne({
                        where: {
                            order_type: "SELL",
                            order_status: "OPEN",
                            order_ladder_id: orderObject.order_ladder_id,
                            isDeletedOrders: false,
                            previous_ladder_order_id: orderObject.previous_ladder_order_id,
                            order_follow_up: "Buy&Sell"
                        },
                        raw: true
                    });

                    if (correspondingSellOrder) {
                        if (Math.abs(convertToUnits(correspondingSellOrder.order_units)) == convertToUnits(ladderOrderSize)) {
                            try {
                                if (correspondingSellOrder.broker_gtt_id) {
                                    await cancelGTTRealOrder(correspondingSellOrder);
                                } else {
                                    await cancelRealOrder(correspondingSellOrder);
                                }

                                const sellOrderObject = {
                                    order_type: "SELL",
                                    order_status: "OPEN",
                                    order_ladder_name: correspondingSellOrder.order_ladder_name,
                                    order_user_id: correspondingSellOrder.order_user_id,
                                    order_position_id: correspondingSellOrder.order_position_id,
                                    order_ladder_id: correspondingSellOrder.order_ladder_id,
                                    order_automated: 1,
                                    order_open_price: convertToCurrency(correspondingSellOrder.order_open_price) - ladderStepSize,
                                    order_trading_mode: correspondingSellOrder.order_trading_mode,
                                    order_units: -convertToUnits(executedUnits),
                                    order_closed_units: correspondingSellOrder.order_closed_units,
                                    order_cash_gain: 0,
                                    order_realized_profit: 0,
                                    order_exchange: correspondingSellOrder.order_exchange,
                                    order_ticker_id: correspondingSellOrder.order_ticker_id,
                                    order_stock_name: correspondingSellOrder.order_stock_name,
                                    previous_ladder_order_id: correspondingSellOrder.previous_ladder_order_id,
                                    cumulative_executed_orders:
                                        correspondingSellOrder?.cumulative_executed_orders + 1 || 0,
                                    order_settled_trade_units: 0,
                                    order_unsettled_trade_units: 0,
                                    order_lad_unsold_stocks_cash_gain: 0.0,
                                };

                                const createOrderList = await createRealTradingOrder(sellOrderObject);
                                const previousTrade = await dd_trades.findOne({
                                    attributes: ["trade_id"],
                                    where: {
                                        trade_user_id: correspondingSellOrder.order_user_id,
                                        trade_ladder_id: ladderDetails.lad_id,
                                        trade_status: "UNSETTLED",
                                        trade_type: "BUY",
                                    },
                                    raw: true,
                                    order: [["trade_id", "DESC"]],
                                });

                                await createSellOrderTradeRelation(
                                    createOrderList,
                                    ladderDetails,
                                    previousTrade.trade_id,
                                );

                                // after this modify buy order close units in database
                                await dd_orders.update(
                                    { order_closed_units: convertToUnits(executedUnits) },
                                    { where: { order_id: orderObject.order_id } }
                                )
                            } catch (error) {
                                console.log("error in handlePartialFilledOrder", error);
                            }
                        } else if (Math.abs(convertToUnits(correspondingSellOrder.order_units)) < convertToUnits(ladderOrderSize)) {
                            try {
                                const user = { broker: "Zerodha", userId: correspondingSellOrder.order_user_id };
                                const tradingService = new TradingService(user);
                                correspondingSellOrder.order_units = -executedUnits;

                                let modifyResponse = {};
                                if (correspondingSellOrder.broker_gtt_id) {
                                    modifyResponse = await tradingService.modifyGttOrder(correspondingSellOrder);
                                } else {
                                    modifyResponse = await tradingService.modifyOrder(correspondingSellOrder);
                                }

                                if (modifyResponse?.status == true) {
                                    await dd_orders.update(
                                        { order_units: -executedUnits },
                                        { where: { order_id: correspondingSellOrder.order_id } }
                                    )
                                }

                                await updateSellOrderTradeRelation(
                                    correspondingSellOrder,
                                    ladderDetails
                                );

                                // after this modify buy order close units in database
                                await dd_orders.update(
                                    { order_closed_units: convertToUnits(executedUnits) },
                                    { where: { order_id: orderObject.order_id } }
                                )
                            } catch (error) {
                                console.log("error in handle handlePartialFilledOrder", error);
                            }
                        }
                    }
                }
            }
        }
    } catch (error) {
        await create_user_activity(
            `Error occurred for user: ${userId}`,
            userId,
            null,
            { error: error.message },
            "Logging Bugs",
            4,
            null
        );
    }

}

const handleCancelOrdersByBroker = async (orderObject) => {
    try {
        await dd_orders.update(
            { order_status: "CANCELED", order_cancelled_by_broker: "YES", },
            { where: { broker_uid: orderObject.broker_uid } }
        )
    } catch (error) {
        console.log("error in handleCancelOrdersByBroker", error)
    }

}

const handleZerodhaCompletedOrder = async(orderObject, ladderDetails, from, user_id)=>{
    try {
         const { executeOrderForRealTrading } = require("../../../controllers/orderExecution/orderExecutionMethod");
          console.log("from", from, user_id)
        console.log("orderObject__handleCompletedOrder", orderObject)
        if (orderObject && orderObject.order_user_id == user_id) {// order already exist
            const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
            await executeOrderForRealTrading(orderObject, isInitialBuyExecuted, "", orderObject.order_user_id, orderObject.order_trading_mode);
        }
    } catch (error) {
         console.log("Error in handleCompletedOrder: ", error);
    }
}


async function handleRejectedOrder(orderObject, ladderDetails, response, user_id) {
    try {
        if (orderObject && orderObject.order_user_id == user_id) {
            const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
            const message =  response.message || response.status_message || "Order Rejected";
            // const match = message.match(/Low Price Range:(\d+\.\d+)\s+High Price Range:(\d+\.\d+)/);
              const match = message.match(/circuit limit\s*\(([\d.]+)\s*-\s*([\d.]+)\)/i);
            if (match) {
                await handleRejectedOrderDueToCircuitLimit(orderObject, response, match);
            }

            const openOrderList = await fetchUserNormalOpenOrder(orderObject.order_user_id, "REAL");
            if (openOrderList.length == 0) {
                closeWebSocketConnection(orderObject.order_user_id);
            }
              await executeOrderForRealTrading(
                orderObject, 
                isInitialBuyExecuted, 
                message, 
                orderObject.order_user_id, 
                orderObject.order_trading_mode
            );
        }
    } catch (error) {
        console.log("Error in handleRejectedOrder: ", error);
        throw error;
    }
}

const cancelGTTRealOrder = async (orderToCancel) => {
  try {
    if (orderToCancel) {
      const user = {
        broker: "Zerodha",
        userId: orderToCancel.order_user_id,
      };
      const traTradingService = new TradingService(user);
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

const cancelOrderAndOrderTradesFromDb = async (order_id) => {
    await dd_orders_trades.update(
        { ot_order_status: "CANCELED" },
        { where: { ot_order_id: order_id, ot_order_status: "OPEN" } }
    );

    await dd_orders.update(
        { order_status: "CANCELED" },
        { where: { order_id: order_id, order_status: "OPEN" } }
    );
}

const cancelRealOrder = async (orderToCancel) => {
  try {
    if (orderToCancel && orderToCancel.broker_uid) {
      const user = {
        broker: "AngelOne",
        userId: orderToCancel.order_user_id,
      };
      const traTradingService = new TradingService(user);
      const orderStatusResponse = await traTradingService.getOrderDetails(
        orderToCancel
      );

      console.log("orderStatusResponse", orderStatusResponse);

      if (orderStatusResponse.status == "rejected") {
        await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
      } else {
        const cancelOrderResponse = await traTradingService.cancelOrder(
          orderToCancel
        );
        if (cancelOrderResponse.status == true) {
          await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
        }
      }
    } else {
      if (orderToCancel.order_id) {
        await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
        console.log("Order does not exist to cancel.");
      }
    }
  } catch (error) {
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
      ot_trade_execution_price: null,
      ot_trading_mode: ladderDetails.lad_trading_mode,
      ot_trade_units: previousTrade.trade_unsettled_trade_units,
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
      ot_trade_execution_price: null,
      ot_trading_mode: ladderDetails.lad_trading_mode,
      ot_order_units: sellOrderDetails.createOrderList[0].order_units,
      ot_trade_order_units: sellOrderDetails.createOrderList[0].order_units,
      ot_trade_units: previousTrade.trade_unsettled_trade_units,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: ladderDetails.lad_exchange,
      ot_trade_buy_price: previousTrade.trade_execution_price,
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
        if (sellOrderDetails.createOrderList.length != 0) {
          for (const trade of tradesToSettle) {
            (sellOrderTradeObject.ot_trade_id = trade.tradeId),
              (sellOrderTradeObject.ot_trade_order_units = trade.qtySettled),
              await updateOrderTrades(sellOrderTradeObject);
          }
        }
      }
    }
  } catch (error) {
    throw error;
  }
};
module.exports = {
    zerodhaWebSocketOrderStatus,
     handleZerodhaOrderStatus
}