const { processWebhookQueueOrder } = require("../../controllers/webhook/zerodhaWebhookController");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { realTradingOrderQueue, webHookOrderQueue } = require("./queue");
const { getOrderIdDetailsFromRedis, getWebhookFromOrder } = require("./queueMethods");

realTradingOrderQueue.process(async (job) => {
  try {
    const jobId = job.id;
    const orderData = await getOrderIdDetailsFromRedis(jobId);

    if (!orderData?.orderId) {
      console.log("orderData not found for ID:", jobId);
      return;
    }

    const orderId = orderData?.orderId;

    const orderObject = await dd_orders.findOne({
      where: { order_id: orderId, order_status: "OPEN", isDeletedOrders: false, order_trading_mode: "REAL" },
      raw: true,
    });

    if (orderObject) {
      const { executeOrderForRealTrading } = require("../../controllers/websocket/angelOneWebSocket/brokerWebSocketController");
      const ladderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { attributes: ["lad_initial_buy_executed"], raw: true });
      const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
      await executeOrderForRealTrading(orderObject, isInitialBuyExecuted, "", orderObject.order_user_id, orderObject.order_trading_mode)
    }

    return;
  } catch (error) {
    console.error("Error in orderQueue process:", error);
  }
});

webHookOrderQueue.process(async (job) => {
  try {
    const jobId = job.id;
    const payload = await getWebhookFromOrder(jobId);
    if (!payload) {
      console.warn("payload not found for webhook:", payload);
      return; // job completes and is removed
    }
    await processWebhookQueueOrder(payload);
    return;
  } catch (error) {
    console.error("Error in orderQueue process:", error);
  }
});
