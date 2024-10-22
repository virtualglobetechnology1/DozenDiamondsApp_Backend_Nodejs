const { dd_selected_stocks } = require("../../util/associations")
const { errorResponse } = require("../errorhandler/responseHandler")


const getLadderCreationTickers = async (userId) => {

    try {
        const ladderCreationTickerList = await dd_selected_stocks.findAll({
            attributes: ["ss_id", "ss_reg_id", "ss_ticker_id", "ss_ticker", ["ss_simulated_price", "ss_current_price"], "ss_exchange",]
            , where: { ss_reg_id: userId, ss_removed: 0 }, raw: true
        })
        // const currentTradingMode = await checkCurrentSimulationMode(userId)
        // console.log("ladderCreationTickerList", ladderCreationTickerList)
        return { status: true, messsage: "Success", statusCode: 200, data: { ladder_creation_ticker_list: ladderCreationTickerList } }
    }
    catch (error) {
        console.log("error", error)
        errorResponse(res, 500)
    }
}

module.exports = { getLadderCreationTickers }