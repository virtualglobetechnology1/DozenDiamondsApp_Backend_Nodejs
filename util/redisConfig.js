const dotenv = require("dotenv");
dotenv.config();
const redisOptions = {
  host: process.env.REDIS_HOST,
  port: process.env.REDIS_PORT,
  // password: process.env.REDIS_PASSWORD,
};

// if (process.env.REDIS_USE_TLS === "true") {
//   redisOptions.tls = {};
// }

// if (process.env.REDIS_PASSWORD) {
//   redisOptions.password = process.env.REDIS_PASSWORD;
// }
module.exports = { redisOptions };
