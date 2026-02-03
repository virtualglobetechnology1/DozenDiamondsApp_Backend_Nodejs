url = require("url");

const rateLimit = require("express-rate-limit");
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");

const helmet = require("helmet");
const morgan = require("morgan");
const dotenv = require("dotenv");
var http = require("http");

const multer = require("multer");
var responseTime = require("response-time");
global.__basedir = __dirname;
const { swagerSpecs, swaggerUIExpress } = require("./swagger");
const session = require("express-session");
const compression = require("compression");
const { generateSmartApiToken } = require("./controllers/cronScheduler/corn");
const { errorLogger } = require("./controllers/logs/errorLogger");
const WebSocket = require("ws");
const nodemailer = require("nodemailer");
const AWS = require("aws-sdk");

AWS.config.update({
  accessKeyId: "AKIA5J2VLKDRGVCIKD3V",
  secretAccessKey: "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",
  region: "ap-south-1",
});
const fs = require("fs");
const path = require("path");
const util = require("util");
const crypto = require("crypto");

dotenv.config();
const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ noServer: true });
const {
  genericWs,
  userActivityWs,
  ddStockTableWs,
} = require("./controllers/websocket/webSocketInitializer");
const { useTreblle } = require("treblle");
const {
  cronScheduler,
  cronSchedulerToUpdatePreviousClosePriceOfTicker,
} = require("./helpers/crone");
const { userRoute } = require("./routes/user/userRoute");
const { router } = require("./routes/v1/route");
const {
  errorResponse,
  NotFoundError,
} = require("./controllers/errorhandler/responseHandler");
const {
  handleSimulationPaper,
} = require("./controllers/ladder/ladderPracticeMarketMethods");

const { dd_stock } = require("./models/stock/stockModel");
const {
  dd_selected_stocks,
  dd_registrations,
  dd_user_configurations,
} = require("./util/associations");
const {
  addDeviceLog,
  addPlatformActiveLog,
} = require("./controllers/device/deviceLogController");

const {
  getOrderFromRedis,
  orderQueue,
  subscribeQueue,
  getExpirySubscribeUsersFromRedis,
  getNotificationFromRedis,
  userQueue,
  notificationQueue,
  subscribeExpiryQueue,
  handleSubscriptionExpiryNotification,
  webinarOtpQueue,
  getOtpFromRedis,
  gradedLogicQueue,
  getGradedOrderFromRedis,
} = require("./checkQueue");
const { dd_orders } = require("./models/order/orderModel");
const { fomoInitialBuyCash, fomoAddCashOrWithdrawCash, fomoModifyTarget } = require("./controllers/fomo/fomoAlgo");
const { cronJobs } = require("./helpers/cronJobs/cronJobs");

const {
  initializeSocketsForOpenOrdersAndPriceForCircuitLimit,
} = require("./controllers/websocket/angelOneWebSocket/brokerWebSocketController");
const { awsHealth } = require("./controllers/health/healthController");






async function startShoonyaWebSocket(userId) {
  try {
    // 1. Get broker instance from factory
    const broker = BrokerFactory.getBrokerInstance("SHOONYA", userId);

    // 2. Call the WebSocket method defined in ShoonyaBroker
    await broker.webSocketOrderStatus(userId);

    console.log(`✅ Shoonya WebSocket started successfully for user: ${userId}`);
  } catch (error) {
    console.error(`❌ Failed to start Shoonya WebSocket for user ${userId}:`, error);
  }
}



const port = process.env.PORT || 3000;

const intervalForSocketData = process.env.INTERVALFORSOCKETDATA || 300000;
const intervalForAngelOneToken =
  process.env.INTERVALFORANGELONETOKEN || 36000000;
const Queue = require("bull");
const { redisOptions } = require("./util/redisConfig");

const { processNotificationJob } = require("./services/notificationProcessor");

// const notificationQueue = new Queue("notificationQueue", {
//   redis:redisOptions
// });
const cron = require("node-cron");
const {
  runSubscriptionExpiryNotification,
} = require("./controllers/cronScheduler/subscriptionExpiryNotification");

const {
  initializeFunctionsForRealTradingWhenServerRestart,
} = require("./helpers/initializeFunctionsForRealTrading");
const {
  dd_razorpay_transactions,
} = require("./models/transactions/ddRazorpayModel");
const {
  checkLadderLimitForUser,
} = require("./controllers/ladder/ladderMethods");

const { gradedLogicToSellOrder, gradedLogicTBuyOrder } = require("./controllers/gradedLogic/gradedLogicAlgo");
const { shoonyaWebsocketOrderStatus } = require("./controllers/websocket/shoonyaWebsocket/brokerWebSocketController");
const BrokerFactory = require("./broker/brokerFactory");
const { razorpayWebhook } = require("./controllers/subscription/subscription");
const { startEnqueuer } = require("./services/reminder/reminderEnqueuer");
const { startWebinarOtpCron } = require("./helpers/cronJobs/webinarOtpCron");
const zerodhaRouter = require("./routes/v1/zerodhaRoutes");


function validateWebhookSignature(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return expectedSignature === signature;
}
const rawBodySaver = (req, res, buf) => {
  if (buf && buf.length) {
    req.rawBody = buf.toString('utf8');
  }
}
app.post('/razorpay/webhook', express.raw({ type: 'application/json', verify: rawBodySaver }), razorpayWebhook);
app.use(express.json());
// app.post("/razorpay/webhook", async (req, res) => {
//   try {
//     const secret = "12345678";
//     const signature = req.headers["x-razorpay-signature"];
//     const isValid = await validateWebhookSignature(
//       JSON.stringify(req.body),
//       signature,
//       secret
//     );

//     if (!isValid) {
//       console.warn("Invalid webhook signature");
//       return res.status(400).json({ error: "Invalid signature" });
//     }
//     const { event, payload } = req.body;
//     if (event === "payment.captured") {
//       const payment = payload.payment.entity;
//       console.log("Payment captured:", payment);

//       await dd_razorpay_transactions.update({
//         status: 'paid',
//         payment_id: payment.id,
//         payment_method: payment.method,
//         payment_capture: 1,
//         updated_at: new Date(),
//       }, {
//         where: { razorpay_order_id: payment.order_id }
//       });

//       await dd_user_configurations.update({
//         user_subscription_verified: "ACTIVE"
//       }, {
//         where: { user_id: payment.notes.user_id }
//       });


//       await dd_user_configurations.update(
//         {
//           user_subscription_verified: true,
//         },
//         {
//           where: { user_id: payment.notes.user_id },
//         }
//       );
//     } else if (event === "payment.failed") {
//       const payment = payload.payment.entity;
//       await dd_razorpay_transactions.update(
//         {
//           status: "failed",
//           error_code: payment.error_code,
//           error_description: payment.error_description,
//           error_source: payment.error_source,
//           error_step: payment.error_step,
//           error_reason: payment.error_reason,
//           updated_at: new Date(),
//         },
//         {
//           where: { razorpay_order_id: payment.order_id },
//         }
//       );
//     }

//     return res.status(200).send("Webhook received");
//   } catch (err) {
//     console.error("❌ Error verifying webhook:", err.message);
//     res.status(500).json({ status: "error", error: err.message });
//   }
// });

app.use(
  session({
    secret: "secret-key",
    resave: false,
    saveUninitialized: false,
  })
);

app.use(
  cors({
    origin: "*",
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
  })
);
// pushing new code
// useTreblle(app, {
//   apiKey: "3GZzhcNlFbmgvx2WdRPI3FnjM2PNo7OciciK2slUsCqDLsrGzd2O4OzBls1bXA6B",
//   projectId: "5TZjlsg64jMTJX3",
// });
app.use(compression());
app.use(responseTime());
// app.use(upload.none());
app.use(bodyParser.json());
app.use(
  "/api-docs",
  swaggerUIExpress.serve,
  swaggerUIExpress.setup(swagerSpecs)
);

app.use((req, res, next) => {
  console.log("here is the req in the app.use", req.params, req.query);
  const params = {
    routeParams: req.body,
    queryParams: req.query,
  };
  console.log("here is the log", params);
  errorLogger.info(
    `Incoming request: ${req.method} ${req.url}, Parameters: ${JSON.stringify(
      params
    )}`
  );

  next();
});
app.use("/", (req, res, next) => {
  console.log("Request URL:", req.url);
  next();
});

app.use("/", zerodhaRouter);
app.use("/api/v1", router);

app.use("/user", userRoute);

app.use("/health", awsHealth);

app.use((err, req, res, next) => {
  errorLogger.error(`Error: ${err.message}`);
  errorResponse(res, 500);
});
// adding test for cicd

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too Many Requests",
});

// app.use(limiter);
app.use(helmet());
setInterval(() => {
  cronScheduler();
  console.log("1-hour completed");
}, intervalForAngelOneToken);

app.use(morgan("combined"));

app.use(bodyParser.json());
app.use(
  bodyParser.urlencoded({
    extended: true,
  })
);
app.use((req, res, next) => {
  return res.status(404).json({
    status: false,
    message: "API endpoint not found.",
  });
});
app.post("/webhook", async (req, res) => {
  // const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  try {
    console.log("is this weebhook called");
    const crypto = require("crypto");
    const shasum = crypto.createHmac("sha256", "jcEo2iDzKAY9vRyLm3u9ITjF");
    shasum.update(JSON.stringify(req.body));
    const signature = shasum.digest("hex");
    console.log("signature", signature);
    if (signature === req.headers["x-razorpay-signature"]) {
      const { event, payload } = req.body;
      console.log("event", event, payload);

      // Handle subscription status updates
      switch (event) {
        case "subscription.created":
          const subscriptionCreated = payload.subscription.entity;
          const subscriptionIdCreated = subscriptionCreated.id;

          console.log("subsciption.created", subscriptionCreated);
          await dd_subscriptions.update(
            { status: "created" },
            {
              where: {
                razorpay_subscription_id: subscriptionIdCreated,
              },
            },
            { raw: true }
          );
          break;

        case "subscription.paid":
          const subscriptionPaid = payload.subscription.entity;

          console.log("subsciption.created", subscriptionPaid);
          // Update the subscription status to 'paid' in the database
          await dd_subscriptions.update(
            { status: "Paid" },
            {
              where: {
                razorpay_subscription_id: payload.subscription.entity.id,
              },
            },
            { raw: true }
          );

          break;

        case "subscription.failed":
          const subscriptionFailed = payload.subscription.entity;

          console.log("subsciption.created", subscriptionFailed);
          // Update the subscription status to 'failed' in the database

          await dd_subscriptions.update(
            { status: "Failed" },
            {
              where: {
                razorpay_subscription_id: payload.subscription.entity.id,
              },
            },
            { raw: true }
          );
          break;

        default:
          console.log("Unhandled event:", event);
          break;
      }

      return res.status(500).send({ status: true });
    } else {
      res.status(400).send("Invalid signature");
    }
  } catch (err) {
    console.log("Error in the webbook", err);
    return res.status(500).send({ status: false });
  }
});

app.use((req, res) => {
  return errorResponse(
    res,
    new NotFoundError(
      "Route not found",
      404,
      "The requested route does not exist."
    ),
    req.url
  );
});

cron.schedule("* 10 * * *", runSubscriptionExpiryNotification, {
  timezone: "Asia/Kolkata",
});

startEnqueuer()

notificationQueue.process("notification", async (job) => {
  try {
    const jobId = job.id;
    await processNotificationJob(job);
  } catch (error) {
    console.error("here is the error", error);
    throw error;
  }
});

subscribeExpiryQueue.process("expire-subscribe", async (job) => {
  const { reg_id } = job.data;
  await handleSubscriptionExpiryNotification(reg_id);

});

subscribeQueue.process(async (job) => {
  try {
    console.log("here is the job", job);
    const jobId = job.id;

    const orderId = await getExpirySubscribeUsersFromRedis(jobId);

    console.log("user250s", orderId);
    // const usersToNotify = job.data.usersToNotify;
    // console.log("usersToNotify", usersToNotify);
    // for (const user of usersToNotify) {
    //   await sendSubscriptionExpiryNotification(user);
    // }
    // return Promise.resolve();
  } catch (error) {
    console.error("here is the error", error);
  }
});

async function refreshSmartApiToken() {
  try {
    // await userQueue.obliterate({ force: true });
    let newToken = await generateSmartApiToken();

    if (!newToken || newToken === "undefined") {
      newToken = await generateSmartApiToken();
    }
    console.log("New AngelOne token");
  } catch (error) {
    console.error("Error refreshing Smart API Token:", error);
  }
}
setInterval(refreshSmartApiToken, intervalForAngelOneToken);

notificationQueue.process(async (job) => {
  try {
    await processNotificationJob(job);
  } catch (error) {
    console.error("here is the error", error);
    throw error;
  }
});

// orderQueue.process(async (job) => {
//   try {
//     const jobId = job.id;
//     const orderId = await getOrderFromRedis(jobId);
//     const orderDetail = await dd_orders.findOne({
//       where: { order_id: orderId },
//       raw: true,
//     });
//     console.log("is_order_executed", orderDetail);
//     if (orderDetail.order_status === "CLOSED") {
//       console.log("it is closed");
//       return Promise.resolve();
//     } else {
//       Promise.resolve();
//       await fomoInitialBuyCash(orderDetail);
//     }

//   } catch (error) {
//     console.error("here is the error", error);
//   }
// });
require("./services/queue/queueProcess");

orderQueue.process(async (job) => {
  try {
    const jobId = job.id;
    const orderId = await getOrderFromRedis(jobId);
    const orderDetail = await dd_orders.findOne({
      where: { order_id: orderId, isDeletedOrders: false },
      raw: true,
    });
    if (!orderDetail) {
      console.warn("Order not found for ID:", orderId);
      return; // job completes and is removed
    }
    console.log("is_order_executed", orderDetail);
    if (orderDetail.order_status === "CLOSED") {
      console.log("Order is CLOSED. Removing from queue.");
      return; // resolves -> job removed from queue
    }
    // Order is not executed — take action
    if (orderDetail.order_follow_up == "ADD_CASH" || orderDetail.order_follow_up == "WITHDRAW_CASH") {
      await fomoAddCashOrWithdrawCash(orderDetail); // might requeue internally
    } else if (orderDetail.order_follow_up == "MODIFY_TARGET") {
      await fomoModifyTarget(orderDetail); // might requeue internally
    }
    else {
      await fomoInitialBuyCash(orderDetail); // might requeue internally
    }
    return;
  } catch (error) {
    console.error("Error in orderQueue process:", error);
  }
});

webinarOtpQueue.process(async (job) => {
  try {
    const jobId = job.id;
    const otpData = await getOtpFromRedis(jobId);
    if (!otpData) {
      console.warn("OTP not found for ID:", jobId);
      return; // job completes and is removed
    }
    console.warn("Webinar OTP expired:", otpData);
    return;
  } catch (error) {
    console.error("Error in webinarOtpQueue :", error);
  }
});

gradedLogicQueue.process(async (job) => {
  try {
    const jobId = job.id;
    const orderData = await getGradedOrderFromRedis(jobId);

    if (!orderData) {
      console.warn(`Graded logic order data not found for job ID: ${jobId}`);
      return;
    }

    orderData.currentNumberOfSteps = (parseInt(orderData.currentNumberOfSteps) || 0) + 1;
    if (orderData.order_type == "SELL") {
      await gradedLogicToSellOrder(orderData);
    } else {
      await gradedLogicTBuyOrder(orderData);
    }

  } catch (error) {
    console.error(`Error processing graded logic queue job ID ${job?.id}:`, error);
  }
});

// changeTimeToRecoverInLadder();
setInterval(addDeviceLog, intervalForSocketData);
setInterval(addPlatformActiveLog, intervalForSocketData);
app.set("view engine", "ejs");

app.get("/", function (req, res) {
  res.sendFile(__dirname + "/htmlpage.html");
});
//shoonyaWebsocketOrderStatus(8260)
cronJobs();
startWebinarOtpCron()
// initializeFunctionsForRealTradingWhenServerRestart();
initializeSocketsForOpenOrdersAndPriceForCircuitLimit();
cronSchedulerToUpdatePreviousClosePriceOfTicker();

server.on("upgrade", (request, socket, head) => {
  const pathname = new URL(request.url, `http://${request.headers.host}`)
    .pathname;

  if (pathname == "/ddStockTable") {
    ddStockTableWs.handleUpgrade(request, socket, head, (ws) => {
      ddStockTableWs.emit("connection", ws, request);
    });
  } else if (pathname == "/generic") {
    genericWs.handleUpgrade(request, socket, head, (ws) => {
      genericWs.emit("connection", ws, request);
    });
  } else if (pathname == "/userActivitySocket") {
    userActivityWs.handleUpgrade(request, socket, head, (ws) => {
      userActivityWs.emit("connection", ws, request);
    });
  } else {
    socket.destroy();
  }
});
// scheduleUpdateOfTickerListInDBCron();
refreshSmartApiToken();
// setTimeout(() => startShoonyaWebSocket("8260"), 5000);
server.listen(port, "0.0.0.0", function () {
  console.log(`Node app is running on ${port}`);
});

module.exports = { app, genericWs, orderQueue };
// here is the comment that i am pushing
