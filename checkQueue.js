const Redis = require("ioredis");
const dotenv = require("dotenv");
dotenv.config();
const Queue = require("bull");
const { redisOptions } = require("./util/redisConfig");

const redis = new Redis(redisOptions);

const queueName = `${process.env.REDIS_INITIAL_BUY_QUEUE_NAME}`;

const queueSubscribeName = `${process.env.REDIS_SUBSCRIPTION_EXPIRY}`;

const queueNotificationName = `${process.env.REDIS_NOTIFICATION_QUEUE}`;

const userQueueName = `${process.env.REDIS_userid_QUEUE_NAME}`;

const orderQueue = new Queue(queueName, {
  redis: redisOptions,
});

const subscribeQueue = new Queue(queueSubscribeName, {
  redis: redisOptions,
});

const notificationQueue = new Queue(queueNotificationName, {
  redis: redisOptions,
});

const userQueue = new Queue(userQueueName, {
  redis: redisOptions,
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
};

const getTickerFromRedis = async (jobId) => {
  try {
    const tickerData = await redis.hgetall(
      `bull:${process.env.REDIS_TICKER_QUEUE_NAME}:${jobId}`
    );

    if (!tickerData) {
      console.log(`TickerList ${tickerData} not found in Redis.`);
      throw new Error("tickerData not found in Redis");
    }
    const tickerList = JSON.parse(tickerData.data);
    return tickerList;
  } catch (error) {
    console.error(`Error retrieving ticker from Redis: ${error.message}`);
    throw error;
  }
};

const getNotificationFromRedis = async (userId) => {
  try {
    const job = await notificationQueue.getJob(userId);

    if (!job) {
      console.log(`Job with ID ${job} not found in Bull queue.`);
      throw new Error("Job not found");
    }

    const data = job.data;
    console.log("Job data:", data);

    return data.userId;
    //   const notificationData = await redis.hgetall(`bull:${notification}:${userId}`);
    //   if (!notificationData || Object.keys(notificationData).length === 0) {
    //     console.log(`Notification for user ${userId} not found in Redis.`);
    //     throw new Error("Notification data not found in Redis");
    //   }

    //   const parsedData = JSON.parse(notificationData.data);

    // console.log("Parsed Data:", parsedData);
    //   return parsedData.userId;
  } catch (error) {
    console.error(`Error retrieving notification from Redis: ${error.message}`);
    throw error;
  }
};

module.exports = {
  orderQueue,
  subscribeQueue,
  notificationQueue,
  userQueue,
  getOrderFromRedis,
  getExpirySubscribeUsersFromRedis,
  getNotificationFromRedis,
  getTickerFromRedis,
};
