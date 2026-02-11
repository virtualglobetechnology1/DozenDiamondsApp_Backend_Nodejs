const { create_user_activity } = require("../../controllers/activity/activityMethods.js");
const { REDIS_PROCESS_ORDER_KEY } = require("../../helpers/constants/redisConstant.js");
const { redisOptions } = require("../../util/redisConfig.js");
const { Redis } = require("ioredis");
const redis = new Redis(redisOptions);


const addOrderProcessState = async (orderObject) => {
    const orderId = orderObject.order_id;
    const userId = orderObject.order_user_id;
    try {
        const orderKey = `${REDIS_PROCESS_ORDER_KEY}:${orderId}`;
        const result = await redis.set(orderKey,
            "processing",
            "NX",
            "EX",
            300
        );

        if (!result) {
            console.log(`Order ${orderId} is already being processed.`);
            return false; // another instance is processing
        }
    } catch (error) {
        try {
            await create_user_activity(
                `Redis Order Process Add Failed: ${userId}`,
                userId,
                null,
                { error: error.message },
                "Logging Bugs",
                4,
                null
            );
        } catch (error) {
            console.log("error");
        }
    }
};

const removeOrderProcessState = async (orderObject) => {
    try {
        const orderId = orderObject.order_id;
        const orderKey = `${REDIS_PROCESS_ORDER_KEY}:${orderId}`;

        // Remove the key from Redis
        const result = await redis.del(orderKey);

        if (result === 1) {
            console.log(`Order ${orderId} removed from processing state.`);
        } else {
            console.log(`Order ${orderId} was not found in processing state.`);
        }
    } catch (error) {
        console.error("Error in removeOrderProcessState: ", error);
    }
};

const isOrderProcessStateAlreadyExistInRedis = async (orderObject) => {
    try {
        const orderId = orderObject.order_id;
        const orderKey = `${REDIS_PROCESS_ORDER_KEY}:${orderId}`;

        // Check if the key exists
        const exists = await redis.exists(orderKey);

        // redis.exists returns 1 if exists, 0 if not
        return exists === 1;
    } catch (error) {
        console.error("Error checking order in Redis:", error);
        return false; // safer to assume it's not processing if Redis fails
    }
};

module.exports = { addOrderProcessState, removeOrderProcessState, isOrderProcessStateAlreadyExistInRedis };
