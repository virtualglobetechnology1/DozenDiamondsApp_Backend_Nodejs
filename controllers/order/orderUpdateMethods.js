const { dd_orders } = require("../../models/order/orderModel");
const { InternalServerError } = require("../errorhandler/responseHandler");


const updateOrderRelationParameters = async (orderId, positionId, res) => {
    try {
        console.log(orderId, positionId)
        const updateData = {};

        if (positionId !== null && positionId !== undefined) {
            updateData.order_position_id = positionId;
        }

        //find order cash gain
        // const orderDetails = await dd_orders.findOne({ where: { order_id: orderId }, raw: true })
        // const newOrderRealizeProfit = orderDetails.order_realized_profit + orderRealizedProfit
        // const newOrderExtraCashGenerated = orderDetails.order_extra_cash_generated + orderExtraCashGenerated
        //update
        const isOrderRelationParameters = await dd_orders.update(updateData, { where: { order_id: orderId } })
        console.log('isOrderRelationParameters', isOrderRelationParameters)
    } catch (error) {
        console.log("error", error)
        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while updating order relation parameters in Trading Mode."
            ),
            req.url
          );
    }
}
module.exports = { updateOrderRelationParameters }