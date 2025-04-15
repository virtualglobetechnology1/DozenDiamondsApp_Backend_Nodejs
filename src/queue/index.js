const Redis = require("ioredis");
const dotenv = require("dotenv");
dotenv.config();
const Queue = require("bull");
const { redisOptions } = require("../../util/redisConfig");

const restartSocketQueue = new Queue(process.env.REDIS_RESTART_SOCKET_QUEUE, {
  redis: redisOptions,
});
module.exports = { restartSocketQueue };
