const Queue = require("bull");
const dotenv = require("dotenv");

const jobQueue = new Queue(process.env.REDIS_QUEUE_NAME, {
  redis: {
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT,
  },
});

module.exports = { jobQueue };
