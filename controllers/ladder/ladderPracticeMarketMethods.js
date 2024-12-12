const { errorResponse } = require("../errorhandler/responseHandler");
const { executeOrderForSimulation, cancelSimulatedOrder, fetchAllOpenOrderOfLadder } = require("../order/orderMethods");
const { fetchAllActiveLaddersWhoseInitialBuyisExecyted } = require("./ladderMethods");

const handleSimulationPaper = async (userId, tradingMode, tickerId, res) => {

    try {
        console.log("inside handleSimulationPaper")
        const initialBuyLadderList =
            await fetchAllActiveLaddersWhoseInitialBuyisExecyted(userId, tradingMode);
        console.log("initialBuyLadderList", initialBuyLadderList)
        for (const ladder of initialBuyLadderList) {

            const openOrderList = await fetchAllOpenOrderOfLadder(
                userId,
                tradingMode,
                ladder.lad_id,
                tickerId,
                res
            );
            console.log("openOrderList", openOrderList)
            //send openOrder list to executeOrderForSimulation
            const orderRejectedList = await executeOrderForSimulation(
                openOrderList.orderList,
                false,
                res,
                userId,
                tradingMode
            );

            // cancel rejected orders
            if (orderRejectedList.rejectedOrdersList.length == 1) {
                // cancel rejected orders
                await cancelSimulatedOrder(
                    orderRejectedList.rejectedOrdersList[0].order_id,
                    res
                );
            }
        }
    } catch (error) {
        console.log("error", error)
        return {
            error: error, status: false
        }
    }
}


module.exports = { handleSimulationPaper }