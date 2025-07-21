const { orderQueue, getOrderFromRedis } = require("../checkQueue");
const { fomoInitialBuyCash } = require("../controllers/fomo/fomoAlgo");
const { dd_orders } = require("../models/order/orderModel");

const initializeFunctionsForRealTradingWhenServerRestart = async () => {
    // const waitingJobs = await orderQueue.getJobs();
    // // console.log("waitingJobsfailed",waitingJobs);
    // waitingJobs.forEach(async job => {
    //     try {
    //         const jobId = job.id;
    //         const orderId = await getOrderFromRedis(jobId);
    //         const orderDetail = await dd_orders.findOne({
    //             where: { order_id: orderId },
    //             raw: true,
    //         });
    //         console.log(orderDetail, "isExecuted");
    //         if (orderDetail.order_status === "CLOSED") {
    //             console.log("it is closed");
    //             // return Promise.resolve();
    //         } else {
    //             await fomoInitialBuyCash(orderDetail);
    //         }
    //         Promise.resolve();
    //     } catch (error) {
    //         console.log("error in initializeFunctionsForRealTradingWhenServerRestart", error);
    //     }
    // });
}


module.exports = {
    initializeFunctionsForRealTradingWhenServerRestart
}