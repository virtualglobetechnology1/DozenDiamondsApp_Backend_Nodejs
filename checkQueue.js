const Redis = require("ioredis");
const dotenv = require("dotenv");
dotenv.config();
const Queue = require("bull");
const { redisOptions } = require("./util/redisConfig");

const queueName = `{${process.env.REDIS_INITIAL_BUY_QUEUE_NAME}}`;

const queueSubscribeName = `{${process.env.REDIS_SUBSCRIPTION_EXPIRY}}`;

const orderQueue = new Queue(queueName, {
  redis: redisOptions,
});

const subscribeQueue = new Queue(queueSubscribeName, {
  redis: redisOptions,
});


const notificationQueue = new Queue("notificationQueue", {
  redis: redisOptions,
});

const redis = new Redis(redisOptions);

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


const getExpirySubscribeUsersFromRedis = async (orderId) => {
  try {
    const orderData = await redis.hgetall(
      `bull:${process.env.REDIS_SUBSCRIPTION_EXPIRY}:${orderId}`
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
}
module.exports = { getOrderFromRedis, orderQueue ,getExpirySubscribeUsersFromRedis ,subscribeQueue ,notificationQueue };
