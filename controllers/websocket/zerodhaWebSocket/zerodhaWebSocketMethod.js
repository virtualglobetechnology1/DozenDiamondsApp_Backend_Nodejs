const { realOrderQueue } = require("../../../checkQueue");
const { dd_orders } = require("../../../models/order/orderModel");
const { zerodhaIndividualOrderStatus } = require("../../brokerApis/zerodha/zerodhaMethod");
const { handleUpstoxOrderStatus, handleZerodhaOrderStatus } = require("./zerodhaWebSocketController");

async function handleZerodhaRealTimeOrder(order_id) {
    try {
        console.log(`✅ Executing real order for: ${order_id}`);

        const orderDetails = await dd_orders.findOne({
            where: {
                order_id: order_id,
            },
            raw: true
        })

        console.log("orderDetails15", orderDetails)

        const orderStatusResponse = await zerodhaIndividualOrderStatus(
            orderDetails.broker_order_id,
            orderDetails.order_user_id,
        );



        await handleZerodhaOrderStatus(
            orderStatusResponse?.status,
            orderStatusResponse,
            orderDetails.order_user_id
        )
         const job = await realOrderQueue.getJob(order_id);
        if (orderStatusResponse?.status === "success") {
            console.log("Removing completed job from queue:", job.id);
            await job.remove();
        }


    } catch (error) {
        throw error;
    }
}

module.exports = {
    handleZerodhaRealTimeOrder
}