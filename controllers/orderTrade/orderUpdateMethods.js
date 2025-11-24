const { dd_orders } = require("../../models/order/orderModel");
const {
  dd_orders_trades,
} = require("../../models/ordersTrades/ordersTradesModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const { errorResponse, InternalServerError } = require("../errorhandler/responseHandler");
const { Sequelize } = require("sequelize");
const { convertToCurrency } = require("../reuse/conversion");
const { calculateCashGain } = require("../calculations/calculations");
const { updateTradesParameters } = require("../trade/tradeMethods");
const { sequelizeInstance } = require("../../util/database");
const { create_user_activity } = require("../activity/activityMethods");

const updateOrdersTradeStatusParameters = async (
  orderId,
  orderStatus,
  orderClosedUnits,
  orderCashGain,
  orderType,
  orderExecutionPrice,
  res
) => {
  try {
    const updateData = {};

    if (orderStatus !== null && orderStatus !== undefined) {
      updateData.ot_order_status = orderStatus;
    }

    const unsettledTrades = await dd_orders_trades.findAll({
      where: {
        ot_order_id: orderId,
        ot_order_status: "OPEN",
      },
      order: [["createdAt", "ASC"]],
      raw: true,
    });

    let remainingQuantityToSettle = Math.abs(orderClosedUnits);

    for (let trade of unsettledTrades) {
      const orderTradeId = trade.ot_id;
      const openUnits = trade.ot_order_units - trade.ot_order_closed_units;

      let settleQuantity;

      if (remainingQuantityToSettle > openUnits) {
        settleQuantity = openUnits;
        remainingQuantityToSettle -= openUnits;
      } else {
        settleQuantity = remainingQuantityToSettle;
        remainingQuantityToSettle = 0;
      }

      if (orderType === "SELL") {
        settleQuantity = -Math.abs(settleQuantity);
      }

      const newClosedUnits = trade.ot_order_closed_units + settleQuantity;
      const newCashGain = (trade.ot_cash_gain || 0) + (orderCashGain || 0);
      const executionPrice = orderExecutionPrice;

      await dd_orders_trades.update(
        {
          ot_order_closed_units: newClosedUnits,
          ot_cash_gain: newCashGain,
          ot_trade_execution_price: executionPrice,
        },
        {
          where: { ot_id: orderTradeId },
        }
      );

      if (newClosedUnits === trade.ot_order_units) {
        await dd_orders_trades.update(
          {
            ot_order_status: "CLOSED",
          },
          {
            where: { ot_id: orderTradeId },
          }
        );
      }

      if (remainingQuantityToSettle === 0) {
        break;
      }
    }

    if (remainingQuantityToSettle > 0) {
    }
  } catch (error) {
    console.log("inside OrderTrades statusParamerter", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating order trades status parameters."
      ),
      req.url
    );
  }
};
const updateOrderTradesParameters = async (
  orderId,
  orderClosedUnits,
  orderExecutionPrice
) => {
  try {
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });
    const unsettledTrades = await dd_orders_trades.findAll({
      where: {
        ot_order_id: orderId,
        ot_user_id: orderDetails.order_user_id,
        ot_order_status: "OPEN",
      },
      order: [["createdAt", "DESC"]],
      raw: true,
    });

    let remainingQtyToSettle = orderClosedUnits;

    for (const orderTrade of unsettledTrades) {
      let qtyToSettle = Math.min(
        remainingQtyToSettle,
        orderTrade.ot_trade_order_units
      );

      remainingQtyToSettle -= qtyToSettle;

      let cashGain = await calculateCashGain(orderClosedUnits, orderExecutionPrice);

      await dd_orders_trades.update(
        {
          ot_order_closed_units: Math.max(0, qtyToSettle),
          ot_trade_execution_price: orderExecutionPrice,
          ot_order_status: "CLOSED",
          ot_cash_gain: cashGain,
        },
        { where: { ot_id: orderTrade.ot_id } }
      );

      const fetchUnsettledTradeUnits = await dd_trades.findByPk(
        orderTrade.ot_trade_id,
        { raw: true }
      );

      let newUnsettledTradeUnits =
        convertToCurrency(
          fetchUnsettledTradeUnits.trade_unsettled_trade_units
        ) + qtyToSettle;

      if (newUnsettledTradeUnits < 0) {
        remainingQtyToSettle = newUnsettledTradeUnits;
        newUnsettledTradeUnits = 0;
      }

      await dd_trades.update(
        { trade_unsettled_trade_units: newUnsettledTradeUnits },
        { where: { trade_id: orderTrade.ot_trade_id } }
      );

      const tradeDetails = await dd_trades.findByPk(orderTrade.ot_trade_id, {
        raw: true,
      });

      if (tradeDetails.trade_unsettled_trade_units == 0) {
        await dd_trades.update(
          { trade_status: "SETTLED" },
          { where: { trade_id: orderTrade.ot_trade_id } }
        );
      }
    }

    if (unsettledTrades.length == 0) {
      await updateTradesParameters(orderId, orderClosedUnits);
    }
  } catch (error) {
    await create_user_activity(
      "Error from updateOrderTradesParameteres function",
      "000",
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    throw error;
  }
};
module.exports = {
  updateOrdersTradeStatusParameters,
  updateOrderTradesParameters,
};
