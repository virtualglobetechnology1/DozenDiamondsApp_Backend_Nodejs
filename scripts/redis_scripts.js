const {Redis} = require("ioredis");
const { redisOptions } = require("../util/redisConfig");

const redis = new Redis(redisOptions);

async function fixKeys() {
  const keys = await redis.keys("undefined:*");

  for (const key of keys) {
    const newKey = key.replace(/^undefined:/, "orderbook:");
    console.log(`Renaming ${key} -> ${newKey}`);
    await redis.rename(key, newKey).catch(err => {
      if (err.message.includes("no such key")) {
        console.log(`Key ${key} already handled`);
      } else {
        throw err;
      }
    });
  }
  redis.disconnect();
}

fixKeys();
