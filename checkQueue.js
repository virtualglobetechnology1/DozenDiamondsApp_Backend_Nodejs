const Redis = require("ioredis");
const dotenv = require("dotenv");
dotenv.config();
const Queue = require("bull");
const orderQueue = new Queue(
  process.env.REDIS_INITIAL_BUY_QUEUE_NAME,
  `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`
);

const redis = new Redis({
  host: process.env.REDIS_HOST,
  port: process.env.REDIS_PORT,
  password: process.env.REDIS_PASSWORD, // Optional if Redis requires authentication
});

/**
 * Retrieves order data from Redis using the orderId.
 * @returns {Promise<Object|null>} - Returns order data if found, otherwise null.
 */

const getOrderFromRedis = async (orderId) => {
  try {
    const orderData = await redis.hgetall(
      `bull:${process.env.REDIS_INITIAL_BUY_QUEUE_NAME}:${orderId}`
    );

    if (!orderData) {
      console.log(`Order ${orderId} not found in Redis.`);
      throw new Error("orderData not found in Redis");
    }
    const data = JSON.parse(orderData.data);
    return data.order_id;
  } catch (error) {
    console.error(`Error retrieving order from Redis: ${error.message}`);
    throw error;
  }
};

module.exports = { getOrderFromRedis, orderQueue };
