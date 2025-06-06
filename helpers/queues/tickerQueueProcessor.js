// const { getTickerFromRedis, tickerQueue } = require("../../checkQueue");
// const { checkToConvertGttOrderToLimitOrder } = require("../../controllers/websocket/angelOneWebSocket/brokerWebSocketController");

// const tickerQueueProcessor = async () => {
//     tickerQueue.process(async (job) => {
//         try {
//             const jobId = job.id;
//             const tickerList = await getTickerFromRedis(jobId);
//             // console.log("tickerList____", tickerList);

//             if (tickerList.length > 0) {
//                 await checkToConvertGttOrderToLimitOrder(tickerList);
//                 await job.remove();
//                 return Promise.resolve();
//             }

//         } catch (error) {
//             console.error("here is the error", error);
//         }
//     });
// }

// module.exports = {
//     tickerQueueProcessor
// }