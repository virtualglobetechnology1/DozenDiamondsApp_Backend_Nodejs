require("dotenv").config();
const { where } = require("sequelize");
const { dd_orders } = require("../../models/order/orderModel.js");
const { redisOptions } = require("../../util/redisConfig.js");
const { create_user_activity } = require("../activity/activityMethods.js");
const { Redis } = require("ioredis");
const redis = new Redis(redisOptions);

const orderBook = "orderbook";

const addOrderInRedisOrderBook = async (
  stockName,
  exchange,
  price,
  orderId,
  orderType,
  orderUserId
) => {
  let redisOutput = null;

  try {
    const upperCaseOrderType = orderType.toUpperCase();
    console.log("Adding the order in the redis order book");

    const orderKey = `orderBook:${stockName}:${exchange}:${upperCaseOrderType}`;

    console.log(
      "Adding the order in the redis orderbook with key:",
      orderKey
    );

    redisOutput = await redis.zadd(
      orderKey,
      Number(price),
      orderId
    );

    console.log(
      "Result of adding order in orderBook:",
      redisOutput
    );

    return redisOutput;
  } catch (error) {
    console.error(
      "Error while adding orders in redis:",
      error
    );

    await create_user_activity(
      "Redis Order Book Add Failed",
      orderUserId,
      null,
      redisOutput,
      orderType,
      1,
      null,
      null
    );

    throw error;
  }
};


const removeOrderFromRedisOrderBook = async (orderId) => {
  try {
    const orderDetails = await dd_orders.findByPk(orderId, {
      attributes: ["order_stock_name", "order_exchange", "order_type"], // Replace with the fields you want
    });
    const stockName = orderDetails.order_stock_name.toUpperCase();
    const exchange = orderDetails.order_exchange.toUpperCase();
    const orderType = orderDetails.order_type.toUpperCase();
    const orderKey = `${orderBook}:${stockName}:${exchange}:${orderType}`;
    const result = await redis.zrem(orderKey, orderId);
    if (result === 0) {
      console.log(`No key found with orderId: ${orderId}`);
      // throw new Error(`No key found with orderId: ${orderId}`);
    } else {
      console.log("Removed from redis orderBook: ", orderId);
    }
  } catch (error) {
    console.error("Error in removeOrderFromRedisOrderBook: ", error);
    throw error;
  }
};

const isOrderAlreadyExistInRedis = async (orderType, stockName, exchange, orderId) => {
  const upperCaseOrderType = orderType.toUpperCase();
  const orderKey = `${"orderBook"}:${stockName}:${exchange}:${upperCaseOrderType}`;
  const isExist = await redis.zrank(orderKey, orderId);
  if (isExist !== null) {
    return true;
  } else {
    return false;
  }
}

module.exports = { addOrderInRedisOrderBook, removeOrderFromRedisOrderBook, isOrderAlreadyExistInRedis };
