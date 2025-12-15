const Queue = require("bull");
const { REDIS_REAL_TRADING_QUEUE_NAME } = require("../../helpers/constants/queueContant");
const { redisOptions } = require("../../util/redisConfig");

const realTradingOrderQueue = new Queue(REDIS_REAL_TRADING_QUEUE_NAME, {
  redis: redisOptions,
});

module.exports = {
    realTradingOrderQueue
}
