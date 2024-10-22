const { dd_trades } = require("../../models/trade/tradeModels")
const { successResponse, errorResponse } = require("../errorhandler/responseHandler")
const { convertToUnits } = require("../reuse/conversion")
const { getCurrentPrice } = require("../reuse/reusableMethods")


const fetchAllUnsettledTrades = async (req, res) => {

    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const tradeDetails = await dd_trades.findAll({ where: { trade_user_id: userId, trade_status: "UNSETTLED", trade_trading_mode: tradingMode }, raw: true })
        // console.log("trade", tradeDetails)

        for (let trade of tradeDetails) {
            //find current price and store in order object
            trade.current_price = await getCurrentPrice(trade.trade_ticker_id, userId, tradingMode)
        }
        return successResponse(res, 200, "Success", tradeDetails)
    } catch (error) {
        console.log("error", error)
        return errorResponse(res, 500)
    }
}

module.exports = { fetchAllUnsettledTrades }