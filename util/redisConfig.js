const dotenv = require("dotenv");
dotenv.config();
const redisOptions = {
  host: process.env.REDIS_HOST,
  port: process.env.REDIS_PORT,
  password: process.env.REDIS_PASSWORD, // Add the Redis password here
};

module.exports = { redisOptions };
