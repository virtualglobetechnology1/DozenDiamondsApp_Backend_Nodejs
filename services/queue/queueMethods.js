const Redis = require("ioredis");
const { redisOptions } = require("../../util/redisConfig");
const redis = new Redis(redisOptions);
const { REDIS_REAL_TRADING_QUEUE_NAME, REDIS_REAL_WEBHOOK_ORDER_QUEUE_NAME } = require("../../helpers/constants/queueContant");
const { processWebhookQueueOrder } = require("../../controllers/webhook/zerodhaWebhookController");

const getOrderIdDetailsFromRedis = async (jobId) => {
  try {
    const orderData = await redis.hgetall(
      `bull:${REDIS_REAL_TRADING_QUEUE_NAME}:${jobId}`
    );
    if (!orderData) {
      console.log(`orderData ${jobId} not found in Redis.`);
      throw new Error("orderData not found in Redis");
    }
    const data = JSON.parse(orderData.data);
    return data;
  } catch (error) {
    console.error(`Error retrieving order data from Redis: ${error.message}`);
    throw error;
  }
};

const getWebhookFromOrder = async (jobId) => {
  try {
    const payload = await redis.hgetall(
      `bull:${REDIS_REAL_WEBHOOK_ORDER_QUEUE_NAME}:${jobId}`
    );
    if (!payload) {
      console.log(`payload ${jobId} not found in Redis.`);
      throw new Error("payload not found in Redis");
    }
    const data = JSON.parse(payload.data);
    await processWebhookQueueOrder(data);
    return data;
  } catch (error) {
    console.error(`Error retrieving order data from Redis: ${error.message}`);
    throw error;
  }
};


module.exports = {
  getOrderIdDetailsFromRedis,
  getWebhookFromOrder
}