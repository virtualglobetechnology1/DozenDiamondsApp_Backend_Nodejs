
const WebSocket = require("ws")
const { errorResponse, successResponse } = require("../errorhandler/responseHandler")
const { convertToUnits } = require("../reuse/conversion")
const { dd_selected_stocks } = require("../../util/associations")


const triggerDozendiamondsWebSocket = async (req, res) => {

    try {
        const userId = convertToUnits(req.params.id)
        const userSelectedStocks = await dd_selected_stocks.findAll({ attributes: ["ss_ticker", "ss_ticker_id", "ss_isin_no", "ss_exchange", "ss_ltp_provided_by_broker"], where: { ss_reg_id: userId, ss_removed: 0 }, raw: true })
        // console.log("userSelectedStocks", userSelectedStocks)

        const tokenTickerIdList = userSelectedStocks.map((tickerId) => tickerId.ss_ticker_id)
        const tokenInt = userSelectedStocks[0].ss_ticker_id
        console.log("tokenInt", tokenInt)
        const ws = new WebSocket("ws://localhost:8080")

        ws.on('open', () => {
            ws.send(JSON.stringify({ action: 'startMonitoring', tokenInt, userId }));

            return successResponse(res, 200, `Started monitoring ${tokenInt},${userId}`)
            // res.json({ status: true, message: `Started monitoring ${tokenInt},${userId}` });
        });

        ws.on('message', (data) => {
            console.log('WebSocket message:', data);
        });

        ws.on('close', () => {
            console.log('WebSocket connection closed');
        });
    } catch (error) {
        console.log("error", error)
        return errorResponse(res, 500, "Server Error", error)
    }
}


module.exports = { triggerDozendiamondsWebSocket }