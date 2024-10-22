
const { dd_orders } = require("../../models/order/orderModel")
const { dd_orders_trades } = require("../../models/ordersTrades/ordersTradesModel")
const { errorResponse, successResponse } = require("../errorhandler/responseHandler")
const { convertToUnits } = require("../reuse/conversion")

const fetAllDataFromOrderTradesTbl = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const orderTradeList = await dd_orders_trades.findAll({ where: { ot_user_id: userId, ot_order_status: "OPEN", ot_trading_mode: tradingMode }, raw: true })
        successResponse(res, 200, "Success", orderTradeList)
    }
    catch (error) {

        errorResponse(res, 500)
    }
}
const fetchAllClosedOrderTrades = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const orderTradeList = await dd_orders_trades.findAll({ where: { ot_user_id: userId, ot_order_status: "CLOSED", ot_trading_mode: tradingMode }, raw: true })
        successResponse(res, 200, "Success", orderTradeList)
    }
    catch (error) {

        errorResponse(res, 500)
    }
}

module.exports = { fetchAllClosedOrderTrades, fetAllDataFromOrderTradesTbl }