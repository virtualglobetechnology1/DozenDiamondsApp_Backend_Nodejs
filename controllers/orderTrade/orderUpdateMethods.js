const { dd_orders } = require("../../models/order/orderModel");
const { dd_orders_trades } = require("../../models/ordersTrades/ordersTradesModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const { errorResponse } = require("../errorhandler/responseHandler");
const { Sequelize } = require('sequelize');
const { convertToCurrency } = require("../reuse/conversion");
const { calculateCashGain } = require("../calculations/calculations");
const { updateTradesParameters } = require("../trade/tradeMethods");

const updateOrdersTradeStatusParameters = async (orderId, orderStatus, orderClosedUnits, orderCashGain, orderType, orderExecutionPrice, res) => {
    try {
        // console.log(orderId, orderStatus, orderClosedUnits, orderCashGain);

        const updateData = {};

        if (orderStatus !== null && orderStatus !== undefined) {
            updateData.ot_order_status = orderStatus;
        }

        // Fetch all unsettled trades for the given order
        const unsettledTrades = await dd_orders_trades.findAll({
            where: {
                ot_order_id: orderId,
                ot_order_status: "OPEN" // Not fully closed trades
            },
            order: [['createdAt', 'ASC']], // Order by creation time to settle earlier trades first
            raw: true
        });

        // console.log("unsettledTrades", unsettledTrades);
        let remainingQuantityToSettle = Math.abs(orderClosedUnits); // Use absolute value to settle the units
        // console.log("remainingQuantityToSettle", remainingQuantityToSettle);

        for (let trade of unsettledTrades) {
            const orderTradeId = trade.ot_id; // Assuming 'ot_id' is the primary key of the order trade
            const openUnits = trade.ot_order_units - trade.ot_order_closed_units;
            // console.log("openUnits", openUnits); // Calculate how many units are still open for this trade

            let settleQuantity;

            if (remainingQuantityToSettle > openUnits) {
                // Settle the full open units if the remaining quantity is greater than the open units
                settleQuantity = openUnits;
                remainingQuantityToSettle -= openUnits;
            } else {
                // Settle the remaining quantity
                settleQuantity = remainingQuantityToSettle;
                remainingQuantityToSettle = 0; // No more quantity left to settle after this trade
            }

            // Handle Sell Orders (negative values)
            if (orderType === 'SELL') {
                settleQuantity = -Math.abs(settleQuantity); // Make sure to store sell orders as negative
            }

            // Calculate new closed units and cash gain for this trade
            const newClosedUnits = trade.ot_order_closed_units + settleQuantity;
            const newCashGain = (trade.ot_cash_gain || 0) + (orderCashGain || 0);
            const executionPrice = orderExecutionPrice;

            // Update the trade record
            await dd_orders_trades.update({
                ot_order_closed_units: newClosedUnits,
                ot_cash_gain: newCashGain,
                ot_trade_execution_price: executionPrice
            }, {
                where: { ot_id: orderTradeId }
            });

            // If all units are settled, mark the trade as closed (optional, depending on your logic)
            if (newClosedUnits === trade.ot_order_units) {
                await dd_orders_trades.update({
                    ot_order_status: 'CLOSED' // You can use whatever status indicates closure
                }, {
                    where: { ot_id: orderTradeId }
                });
            }

            if (remainingQuantityToSettle === 0) {
                break; // Stop if all the quantity has been settled
            }
        }

        if (remainingQuantityToSettle > 0) {
            // console.log(`Not enough trades to settle the full quantity. Remaining: ${remainingQuantityToSettle}`);
        }

        // console.log("Updated orders trades successfully");
    } catch (error) {
        console.log("inside OrderTrades statusParamerter", error);
        return errorResponse(res, 500, error);
    }
};
const updateOrderTradesParameters = async (orderId, orderClosedUnits, orderExecutionPrice) => {
    try {
        //find all order trades by order id
        const orderDetails = await dd_orders.findByPk(orderId, { raw: true })
        const unsettledTrades = await dd_orders_trades.findAll({
            where: {
                ot_order_id: orderId,
                ot_user_id: orderDetails.order_user_id,
                ot_order_status: "OPEN" // Not fully closed trades
            },
            order: [['createdAt', 'DESC']], // Order by creation time to settle earlier trades first
            raw: true
        });

        // console.log("unsettledTrades", unsettledTrades)
        //

        //
        let remainingQtyToSettle = orderClosedUnits; //100

        // while (remainingQtyToSettle > 0) {
        // Fetch trade details
        for (const orderTrade of unsettledTrades) {

            let qtyToSettle = Math.min(remainingQtyToSettle, orderTrade.ot_trade_order_units)
            remainingQtyToSettle -= qtyToSettle
// console.log("remainingQtyToSettle", remainingQtyToSettle, qtyToSettle);

            //cash gain
            let cashGain = await calculateCashGain(orderTrade, orderExecutionPrice)


            //update in order_trades tabel
            await dd_orders_trades.update({ ot_order_closed_units: qtyToSettle, ot_trade_execution_price: orderExecutionPrice, ot_order_status: "CLOSED", ot_cash_gain: cashGain }, { where: { ot_id: orderTrade.ot_id } })

            //update in trades tabel
            const fetchUnsettledTradeUnits = await dd_trades.findByPk(orderTrade.ot_trade_id, { raw: true })
            //doing adding bcz in sell units are store in orders tabel in negative
            const newUnsettledTradeUnits = convertToCurrency(fetchUnsettledTradeUnits.trade_unsettled_trade_units) + (qtyToSettle)
            // console.log("newUnsettledTradeUnits", newUnsettledTradeUnits)
            await dd_trades.update({ trade_unsettled_trade_units: newUnsettledTradeUnits }, { where: { trade_id: orderTrade.ot_trade_id } })

            //find if trade_unsettled_trade_units == zero update it to settled
            const tradeDetails = await dd_trades.findByPk(orderTrade.ot_trade_id, { raw: true })
            if (tradeDetails.trade_unsettled_trade_units == 0) {

                await dd_trades.update({ trade_status: "SETTLED" }, { where: { trade_id: orderTrade.ot_trade_id } })
            }
        }

        //below if condition will be removed after fixed
        if (unsettledTrades.length == 0) {
            await updateTradesParameters(orderId, orderClosedUnits)
        }
        // }
    }
    catch (error) {
        console.log("updateOrderTradesParameters", error)
        return errorResponse(res, 500)
    }
}
module.exports = { updateOrdersTradeStatusParameters, updateOrderTradesParameters };
