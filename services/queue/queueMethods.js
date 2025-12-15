const Redis = require("ioredis");
const { redisOptions } = require("../../util/redisConfig");
const redis = new Redis(redisOptions);
const { REDIS_REAL_TRADING_QUEUE_NAME } = require("../../helpers/constants/queueContant");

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


module.exports = {
  getOrderIdDetailsFromRedis,
}