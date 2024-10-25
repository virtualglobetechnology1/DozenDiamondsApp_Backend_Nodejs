
const { dd_orders } = require("../../models/order/orderModel")
const { errorResponse, successResponse } = require("../errorhandler/responseHandler")
const { convertToUnits } = require("../reuse/conversion")
const { getCurrentPrice } = require("../reuse/reusableMethods")

const fetchAllOpenOrder = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const orderList = await dd_orders.findAll({ where: { order_user_id: userId, order_status: "OPEN", order_trading_mode: tradingMode }, raw: true });
        // const orderFollowUp = await dd_orders.findAll({ where: { order_user_id: userId, order_status: "OPEN", order_trading_mode: tradingMode, order_type: "SELL", order_follow_up: "" }})
        
        for (let order of orderList) {
            //find current price and store in order object
            
            order.current_price = await getCurrentPrice(order.order_ticker_id, userId, tradingMode)
        }
        console.log()
        successResponse(res, 200, "Success", orderList)
    }
    catch (error) {
        console.log("fetchAllOrder", error)
        errorResponse(res, 500)
    }
}
const fetchAllClosedOrder = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const orderList = await dd_orders.findAll({ where: { order_user_id: userId, order_status: "CLOSED", order_trading_mode: tradingMode }, raw: true })

        for (let order of orderList) {
            //find current price and store in order object
            order.current_price = await getCurrentPrice(tickerId, userId, tradingMode)
        }

        successResponse(res, 200, "Success", orderList)
    }
    catch (error) {

        errorResponse(res, 500)
    }
}
const fetchAllCanceledOrder = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const orderList = await dd_orders.findAll({ where: { order_user_id: userId, order_status: "CANCELED", order_trading_mode: tradingMode }, raw: true })
        successResponse(res, 200, "Success", orderList)
    }
    catch (error) {

        errorResponse(res, 500)
    }
}

module.exports = { fetchAllClosedOrder, fetchAllOpenOrder, fetchAllCanceledOrder }