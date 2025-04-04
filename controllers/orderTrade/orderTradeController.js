
const { dd_orders } = require("../../models/order/orderModel")
const { dd_orders_trades } = require("../../models/ordersTrades/ordersTradesModel")
const { errorResponse, successResponse, InternalServerError } = require("../errorhandler/responseHandler")
const { convertToUnits } = require("../reuse/conversion")

const fetAllDataFromOrderTradesTbl = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const orderTradeList = await dd_orders_trades.findAll({ where: { ot_user_id: userId, ot_order_status: "OPEN", ot_trading_mode: tradingMode }, raw: true })
        successResponse(res, 200, "Success", orderTradeList)
    }
    catch (error) {
        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while fetching Data From Order Trades."
            ),
            req.url
          );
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

        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while fetching All Closed Order Trades."
            ),
            req.url
          );
    }
}

module.exports = { fetchAllClosedOrderTrades, fetAllDataFromOrderTradesTbl }