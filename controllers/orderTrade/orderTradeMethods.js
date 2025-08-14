const {
  dd_orders_trades,
} = require("../../models/ordersTrades/ordersTradesModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  errorResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");

const updateOrdersTradeStatusParameters = async (
  orderId,
  orderStatus,
  orderClosedUnits,
  orderCashGain,
  res
) => {
  try {
    console.log(orderId, orderStatus, orderClosedUnits, orderCashGain);

    const updateData = {};

    if (orderStatus !== null && orderStatus !== undefined) {
      updateData.ot_order_status = orderStatus;
    }
    if (orderClosedUnits !== null && orderClosedUnits !== undefined) {
      updateData.ot_order_closed_units = orderClosedUnits;
    }
    if (orderCashGain !== null && orderCashGain !== undefined) {
      updateData.ot_cash_gain = orderCashGain;
    }
    // const orderTradesDetails = await dd_orders_trades.findOne({ attributes: ["ot_cash_gain"], where: { order_id: orderId }, raw: true })
    // const newTradeOrderCashGain = orderTradesDetails.ot_cash_gain + orderCashGain
    //update
    const isOrdersTradeStatusParameters = await dd_orders_trades.update(
      updateData,
      { where: { ot_order_id: orderId } }
    );
    console.log("isOrdersTradeStatusParameters", isOrdersTradeStatusParameters);
    console.log("updateData", updateData);
  } catch (error) {
    errorResponse(res, error);
  }
};
const updateOrdersTradePerformanceParameters = async (
  orderId,
  orderRealizedProfit,
  res
) => {
  try {
    console.log(orderId, orderRealizedProfit);
    const updateData = {};

    if (orderRealizedProfit !== null && orderRealizedProfit !== undefined) {
      updateData.ot_realized_profit = orderRealizedProfit;
    }
    // const orderTradesDetails = await dd_orders_trades.findOne({ attributes: ["ot_realized_profit"], where: { order_id: orderId }, raw: true })
    // const newTradeOrderRealizedProfit = orderTradesDetails.ot_realized_profit + orderRealizedProfit
    //update
    const isOrdersTradePerformanceParameters = await dd_orders_trades.update(
      updateData,
      { where: { ot_order_id: orderId } }
    );

    console.log(
      "isOrdersTradePerformanceParameters",
      isOrdersTradePerformanceParameters
    );
    console.log("updateData", updateData);
  } catch (error) {
    throw error;
  }
};
const updateOrdersTradeRelationParameters = async (
  orderId,
  orderTradeId,
  orderLadderId,
  orderPositionId,
  res
) => {
  try {
    console.log(
      "inside order Trades relation params",
      orderId,
      orderTradeId,
      orderLadderId,
      orderPositionId
    );
    const updateData = {};

    if (orderTradeId !== null && orderTradeId !== undefined) {
      updateData.ot_trade_id = orderTradeId;

      const tradeDetails = await dd_trades.findByPk(orderTradeId, {
        raw: true,
      });
      updateData.ot_trade_units = tradeDetails.trade_unsettled_trade_units;
    }
    if (orderLadderId !== null && orderLadderId !== undefined) {
      updateData.ot_ladder_id = orderLadderId;
    }
    if (orderPositionId !== null && orderPositionId !== undefined) {
      updateData.ot_position_id = orderPositionId;
    }

    //update
    const isOrdersTradeDefinationParametersUpdated =
      await dd_orders_trades.update(updateData, {
        where: { ot_order_id: orderId },
      });

      console.log("isOrdersTradeDefinationParametersUpdated",isOrdersTradeDefinationParametersUpdated)

    const updatedRow = await dd_orders_trades.findOne({
      where: { ot_order_id: orderId },
      raw: true,
    });

    console.log("updatedRow",updatedRow)

    if (updatedRow) {
      const tradeDetails = await dd_trades.findOne({
        attributes: ["trade_total_units"],
        where: { trade_id: updatedRow.ot_trade_id },
        raw: true,
      });
            
      console.log("tradeDetails",tradeDetails)


      updatedRow.trade_total_units = tradeDetails?.trade_total_units ?? 0;
      console.log(
        "isOrdersTradeDefinationParametersUpdated",
        isOrdersTradeDefinationParametersUpdated,
        tradeDetails,
        updatedRow
      );
      return updatedRow;
    }
  } catch (error) {
    console.error(
      "here is the error from the updateOrdersTradesRelationParameters: ",
      error
    );
    throw error;
  }
};

//below is using only updating using trade paramerts
const updateTradeOrdersStatusParameters = async (
  orderId,
  tradeExecutionPrice,
  tradeUnits,
  tradeOrderUnits,
  res
) => {
  try {
    //update
    const isTradeOrdersStatusParameters = await dd_orders_trades.update(
      {
        ot_trade_id: orderTradeId,
        ot_ladder_id: orderLadderId,
        ot_position_id: orderPositionId,
      },
      { where: { ot_order_id: orderId } }
    );

    console.log("isTradeOrdersStatusParameters", isTradeOrdersStatusParameters);
  } catch (error) {
    errorResponse(res, 500);
  }
};

const createOrderTrades = async (orderTradeObject, tradingMode, res) => {
  try {
    const orderTradeDetails = await dd_orders_trades.create(orderTradeObject)
    return orderTradeDetails
  } catch (error) {
    console.log(error)
    throw error;
    // return errorResponse(res, 500)
  }
}
const updateOrderTrades = async (orderTradeObject, tradingMode) => {
  try {
    const orderTradeDetails = await dd_orders_trades.update(orderTradeObject, { where: { ot_id: orderTradeObject.ot_id } })
    return orderTradeDetails;
  } catch (error) {
    throw error;
  }
}

module.exports = {
  createOrderTrades,
  updateOrderTrades,
  updateOrdersTradePerformanceParameters,
  updateOrdersTradeRelationParameters,
  updateOrdersTradeStatusParameters,
};
