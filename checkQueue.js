const Redis = require("ioredis");
const moment = require("moment");
const dotenv = require("dotenv");
dotenv.config();
const Queue = require("bull");
const { redisOptions } = require("./util/redisConfig");
const { dd_user_configurations, dd_registrations } = require("./util/associations");
const { dd_razorpay_transactions } = require("./models/transactions/ddRazorpayModel");
const { dd_sms_notification } = require("./models/user/smsNotificationModel");
const { sendEmailToSubscribedUser } = require("./controllers/nodemailer");
const emailNotification = require("./models/user/emailNotificationModel");
const { dd_ladders_implementation } = require("./models/ladder/ladderModels");
const { sendSMS } = require("./controllers/sms/smsService");
const { dd_user_subscribed_plans } = require("./models/UserSubscribedPlans/dd_user_subscribed_plans");
const { cancelOrderAndOrderTradesDueToSubscription } = require("./controllers/brokerApis/angelOneApis/angelOneMethods");
const { NotFoundError } = require("./controllers/errorhandler/responseHandler");

const redis = new Redis(redisOptions);

const queueName = `${process.env.REDIS_INITIAL_BUY_QUEUE_NAME}`;

const queueSubscribeName = `${process.env.REDIS_SUBSCRIPTION_EXPIRY}`;

const queueNotificationName = `${process.env.REDIS_NOTIFICATION_QUEUE}`;

const subscriptionExpiryQueue = `${process.env.REDIS_SUBSCRIPTION_QUEUE}`;

const userQueueName = `${process.env.REDIS_userid_QUEUE_NAME}`;

const webinarOtpQueueName = `${process.env.REDIS_WEBINAR_OTP_QUEUE_NAME}`;

const gradedLogicQueueName = `${process.env.REDIS_GRADED_LOGIC_QUEUE_NAME}`;

const orderQueue = new Queue(queueName, {
  redis: redisOptions,
});

const subscribeQueue = new Queue(queueSubscribeName, {
  redis: redisOptions,
});

const notificationQueue = new Queue(queueNotificationName, {
  redis: redisOptions,
});

const subscribeExpiryQueue = new Queue(subscriptionExpiryQueue, {
  redis: redisOptions,
})

const userQueue = new Queue(userQueueName, {
  redis: redisOptions,
});

const webinarOtpQueue = new Queue(webinarOtpQueueName, {
  redis: redisOptions,
});

const gradedLogicQueue = new Queue(gradedLogicQueueName, {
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
const getGradedOrderFromRedis = async (orderId) => {
  try {
    const redisKey = `bull:${process.env.REDIS_GRADED_LOGIC_QUEUE_NAME}:${orderId}`;
    const orderData = await redis.hgetall(redisKey);

    if (!orderData || Object.keys(orderData).length === 0) {
      console.warn(`Order ${orderId} not found in Redis under key ${redisKey}.`);
      throw new NotFoundError("orderData not found in Redis");
    }

    if (!orderData.data) {
      console.warn(`'data' field missing in Redis hash for order ${orderId}.`);
      throw new NotFoundError("Missing 'data' field in Redis hash");
    }

    const data = JSON.parse(orderData.data);
    return data;
  } catch (error) {
    console.error(`Error retrieving order from Redis: ${error.message}`);
    throw error;
  }
};

const getOtpFromRedis = async (otpId) => {
  try {
    const otpData = await redis.hgetall(
      `bull:${webinarOtpQueueName}:${otpId}`
    );

    if (!otpData) {
      console.log(`Order ${otpId} not found in Redis.`);
      throw new Error("otpData not found in Redis");
    }
    const data = JSON.parse(otpData.data);
    return data;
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


const handleSubscriptionExpiryNotification = async (reg_id) => {
  try {
    console.log(`Processing subscription expiry for user: ${reg_id}`);

    await dd_user_configurations.update(
      { user_subscription_verified: "EXPIRED" , trading_mode:"REAL"   },
      { where: { reg_id } }
    );

    await dd_user_subscribed_plans.update(
      {status: "EXPIRED" },
      { where: { reg_id } }
    )

    const user = await dd_registrations.findOne({
      where: { reg_id },
      attributes: ["reg_email", "reg_username", "reg_mobile"],
    });

    if (!user) {
      console.warn(`No registration found for reg_id: ${reg_id}`);
      return;
    }

    const subsciptionDetails = await dd_razorpay_transactions.findOne({
      where: { reg_id, status: "paid" },
      order: [["created_at", "DESC"]],
      raw: true,
    });

    if (!subsciptionDetails) {
      console.warn(`No paid subscription found for reg_id: ${reg_id}`);
      return;
    }

    const expiryMoment = moment(subsciptionDetails.created_at).add(30, "days");

    const expiryDate = expiryMoment.format("DD-MM-YYYY");
    const expiryTime = expiryMoment.format("hh:mm A");

    const messageText = `Hi ${user.reg_username}, your subscription expired on ${expiryDate} at ${expiryTime}. Please renew it to continue enjoying our services without interruption. - Dozen Diamonds.`;
    const smsResponse = await sendSMS("+91-8956757529", messageText);
    const paramsObj = new URLSearchParams(smsResponse);
    const smsGuid = paramsObj.get('guid');

    await dd_sms_notification.create({
      reg_id,
      reg_mobile: user.reg_mobile,
      message_template: messageText,
      sms_guid: smsGuid,
    });

    const data = {
      user: user.reg_username,
      email: user.reg_email,
      expiry_date: expiryDate,
      subscription_expiry_date: expiryDate,
    };

    const emailSubject = "Subscription Expiry Notification";
    const selectedTemplate = "subscription_expiry_notification";

    const isEmailSent = await sendEmailToSubscribedUser(data, user.reg_email, emailSubject, selectedTemplate);

    await emailNotification.create({
      reg_id,
      recipient_email: user.reg_email,
      subject: emailSubject,
      template_name: selectedTemplate,
    });

    console.log("✅ Notification sent to user:", isEmailSent);
    await dd_ladders_implementation.update(
      { lad_status: "INACTIVE" },
      { where: { lad_user_id: reg_id, lad_deleted: 0, isDeleteLadImp: 0 } }
    )

   await cancelOrderAndOrderTradesDueToSubscription(reg_id);

  } catch (error) {
    console.error(`❌ Error processing subscription expiry for user ${reg_id}:`, error);
    throw error;
  }
};

const getAllGradedOrders = async () => {
  try {
    const jobs = await gradedLogicQueue.getJobs([
      'waiting',
      'active',
      'delayed',
      'completed',
    ]);

    if (!jobs || jobs.length === 0) {
      return [];
    }

    const orders = jobs.map((job) => ({
      jobId: job.id,
      status: job.finishedOn
        ? 'completed'
        : job.processedOn
          ? 'active'
          : 'waiting',
      data: job.data
    }));

    return orders;
  } catch (error) {
    console.error("Error fetching graded orders:", error);
    throw error;
  }
};


module.exports = {
  orderQueue,
  gradedLogicQueue,
  subscribeQueue,
  notificationQueue,
  subscribeExpiryQueue,
  userQueue,
  webinarOtpQueue,
  getOrderFromRedis,
  getGradedOrderFromRedis,
  getOtpFromRedis,
  getExpirySubscribeUsersFromRedis,
  getNotificationFromRedis,
  getTickerFromRedis,
  handleSubscriptionExpiryNotification,
  getAllGradedOrders
};
