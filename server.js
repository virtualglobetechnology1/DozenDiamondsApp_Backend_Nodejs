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
const { dd_selected_stocks, dd_registrations } = require("./util/associations");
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
} = require("./checkQueue");
const { dd_orders } = require("./models/order/orderModel");
const { fomoInitialBuyCash } = require("./controllers/fomo/fomoAlgo");
const { cronJobs } = require("./helpers/cronJobs/cronJobs");

const {
  initializeSocketsForOpenOrdersAndPriceForCircuitLimit,
} = require("./controllers/websocket/angelOneWebSocket/brokerWebSocketController");
const { awsHealth } = require("./controllers/health/healthController");
const {
  dd_subscriptions,
} = require("./models/transactions/ddSubscribtionModel");

const port = process.env.PORT || 3000;

const intervalForSocketData = process.env.INTERVALFORSOCKETDATA || 300000;
const intervalForAngelOneToken =
  process.env.INTERVALFORANGELONETOKEN || 36000000;
const Queue = require("bull");
const { redisOptions } = require("./util/redisConfig");
const {
  processNotificationJob,
} = require("./controllers/services/notificationProcessor");
// const notificationQueue = new Queue("notificationQueue", {
//   redis:redisOptions
// });
const cron = require("node-cron");
const {
  runSubscriptionExpiryNotification,
} = require("./controllers/cronScheduler/subscriptionExpiryNotification");
const { initializeFunctionsForRealTradingWhenServerRestart } = require("./helpers/initializeFunctionsForRealTrading");
app.use(express.json());
app.use(
  session({
    secret: "secret-key",
    resave: false,
    saveUninitialized: false,
  })
);
const upload = multer();
app.use(
  cors({
    origin: "*",
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
  })
);

useTreblle(app, {
  apiKey: "3GZzhcNlFbmgvx2WdRPI3FnjM2PNo7OciciK2slUsCqDLsrGzd2O4OzBls1bXA6B",
  projectId: "5TZjlsg64jMTJX3",
});
app.use(compression());
app.use(responseTime());
app.use(upload.none());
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

cron.schedule("0 10 * * *", runSubscriptionExpiryNotification, {
  timezone: "Asia/Kolkata",
});

notificationQueue.process("notification", async (job) => {
  try {
    const jobId = job.id;
    await processNotificationJob(job);
  } catch (error) {
    console.error("here is the error", error);
    throw error;
  }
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
    await fomoInitialBuyCash(orderDetail); // might requeue internally
    return;
  } catch (error) {
    console.error("Error in orderQueue process:", error);
  }
});

// changeTimeToRecoverInLadder();
setInterval(addDeviceLog, intervalForSocketData);
setInterval(addPlatformActiveLog, intervalForSocketData);
app.set("view engine", "ejs");

app.get("/", function (req, res) {
  res.sendFile(__dirname + "/htmlpage.html");
});

cronJobs();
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

refreshSmartApiToken();

server.listen(port, "0.0.0.0", function () {
  console.log(`Node app is running on ${port}`);
});

module.exports = { app, genericWs, orderQueue };
// here is the comment that i am pushing
