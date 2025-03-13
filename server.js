url = require("url");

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
const { cronScheduler } = require("./helpers/crone");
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
  apiKey: "S37XcYOY1y1F0UdXR4SwPRaGyhuhA4Ov",
  projectId: "Vr9nwCu78HCPfCjO",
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

const { userRoute } = require("./routes/user/userRoute");
const { router } = require("./routes/v1/route");
const { errorResponse } = require("./controllers/errorhandler/responseHandler");
const {
  handleSimulationPaper,
} = require("./controllers/ladder/ladderPracticeMarketMethods");
const {
  handleWebsocket,
} = require("./controllers/websocket/websocketController");
const { dd_stock } = require("./models/stock/stockModel");
const { dd_selected_stocks } = require("./util/associations");
const {
  addDeviceLog,
  addPlatformActiveLog,
} = require("./controllers/device/deviceLogController");
const { cronForInitialBuyOrders } = require("./controllers/fomo/fomoCronJob");
// const { jobQueue } = require("./util/redisConfig");

const port = process.env.PORT || 3000;

const intervalForSocketData = process.env.INTERVALFORSOCKETDATA || 300000;
const intervalForAngelOneToken =
  process.env.INTERVALFORANGELONETOKEN || 36000000;

app.use("/api/v1", router);
app.use("/user", userRoute);

const { getOrderFromRedis, orderQueue } = require("./checkQueue");
const { dd_orders } = require("./models/order/orderModel");
const { fomoInitialBuyCash } = require("./controllers/fomo/fomoAlgo");
const { initializeSocketsForOpenOrders } = require("./controllers/websocket/angelOneWebSocket/brokerWebSocketController");
const { cronJobs } = require("./helpers/cronJobs/cronJobs");
const { tickerQueueProcessor } = require("./helpers/queues/tickerQueueProcessor");

// app.get("/add-job", async (req, res) => {
//   try {
//     const jobData = { name: "Example Job", timestamp: Date.now() };

//     const job = await jobQueue.add(jobData);

//     res.send(`Job added with ID: ${job.id}`);
//   } catch (err) {
//     console.error("here is the error", err);
//   }
// });

// app.get("/job-status/:id", async (req, res) => {
//   const job = await jobQueue.getJob(req.params.id);

//   if (!job) {
//     return res.send("Job not found");
//   }

//   const state = await job.getState();
//   const result = await job.finished().catch((err) => "Not finished yet");

//   res.json({
//     id: job.id,
//     data: job.data,
//     state: state,
//     result: result,
//   });
// });
app.use((err, req, res, next) => {
  errorLogger.error(`Error: ${err.message}`);
  errorResponse(res, 500);
});
app.use((req, res, next) => {
  return res.status(429).send("To Many Requests");
});

app.use(helmet());
setInterval(() => {
  cronScheduler();
  console.log("1-hour completed");
}, intervalForAngelOneToken);
// cronForInitialBuyOrders();

// Process jobs from the queue
// jobQueue.process(async (job) => {
//   console.log(`Processing job with data:`, job.data);
//   // Simulate a time-consuming task
//   await new Promise((resolve) => setTimeout(resolve, 20000));
//   console.log(`Finished processing job ID: ${job.id}`);
//   return { result: "Job completed successfully" };
// });

// Add jobs to the queue through an API endpoint

// Check job status

app.use(morgan("combined"));

app.use(bodyParser.json());
app.use(
  bodyParser.urlencoded({
    extended: true,
  })
);

setInterval(async () => {
  let newToken = await generateSmartApiToken();

  if (newToken == false) {
    newToken = await generateSmartApiToken();
  }
  if (newToken == "undefined") {
    newToken = await generateSmartApiToken();
  }
}, intervalForAngelOneToken);

orderQueue.process(async (job) => {
  try {
    const jobId = job.id;
    const orderId = await getOrderFromRedis(jobId);
    const orderDetail = await dd_orders.findOne({
      where: { order_id: orderId },
      raw: true,
    });
    console.log(orderDetail, "isExecuted");
    if (orderDetail.order_status === "CLOSED") {
      console.log("it is closed");
      return Promise.resolve();
    } else {
      await fomoInitialBuyCash(orderDetail);
    }

    return Promise.resolve();
  } catch (error) {
    console.error("here is the error", error);
  }
});


// 15 minutes in milliseconds
setInterval(addDeviceLog, intervalForSocketData);
setInterval(addPlatformActiveLog, intervalForSocketData);
app.set("view engine", "ejs");

app.get("/", function (req, res) {
  res.sendFile(__dirname + "/htmlpage.html");
});

cronJobs();
tickerQueueProcessor();
initializeSocketsForOpenOrders();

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
server.listen(port, "0.0.0.0", function () {
  console.log(`Node app is running on ${port}`);
});

// Schedule a task to run every 15 minutes

module.exports = { app, genericWs, orderQueue };
