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

const {
  getOrderFromRedis,
  orderQueue,
  notificationQueue,
} = require("./checkQueue");
const { dd_orders } = require("./models/order/orderModel");
const { fomoInitialBuyCash } = require("./controllers/fomo/fomoAlgo");
const { cronJobs } = require("./helpers/cronJobs/cronJobs");
const {
  tickerQueueProcessor,
} = require("./helpers/queues/tickerQueueProcessor");
const {
  initializeSocketsForOpenOrders,
} = require("./controllers/websocket/angelOneWebSocket/brokerWebSocketController");
const { dd_broker } = require("./models/broker/brokerModel");
const { date } = require("joi");

const port = process.env.PORT || 3000;

const intervalForSocketData = process.env.INTERVALFORSOCKETDATA || 300000;
const intervalForAngelOneToken =
  process.env.INTERVALFORANGELONETOKEN || 36000000;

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

app.use("/api/v1", router);
app.use("/user", userRoute);

// added path of static health
app.use("/health", router);

app.use((err, req, res, next) => {
  errorLogger.error(`Error: ${err.message}`);
  errorResponse(res, 500);
});
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too Many Requests",
});

app.use(limiter);
app.use((req, res, next) => {
  return res.status(429).send("Invalid Route");
});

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
function isDifferenceGreaterThan20Hours(timeStr1, timeStr2) {
  const time1 = new Date(timeStr1);
  const time2 = new Date(timeStr2);

  if (isNaN(time1.getTime()) || isNaN(time2.getTime())) {
    return "Invalid date format";
  }

  const differenceMs = time1 - time2;
  const differenceHours = differenceMs / (1000 * 60 * 60); // Convert milliseconds to hours

  return differenceHours > 20;
}

async function refreshSmartApiToken() {
  try {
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
    const { userId } = job.data;
    const currentTime = new Date();
    console.log("here is the current TIme", currentTime);
    const userBrokerDetails = await dd_broker.findOne({
      attributes: ["updated_at"],
      where: { reg_id: userId },
    });

    if (userBrokerDetails) {
      if (userBrokerDetails.updated_at) {
        const difference = isDifferenceGreaterThan20Hours(
          currentTime,
          userBrokerDetails.updated_at
        );
        console.log("here is the difference", difference);
      } else {
        throw Error("Updated at time not found");
      }
    } else {
      throw Error("User broker with reg_id 2306 not found.");
    }
  } catch (error) {
    console.error("here is the error", error);
    throw error;
  }
});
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

setInterval(addDeviceLog, intervalForSocketData);
setInterval(addPlatformActiveLog, intervalForSocketData);
app.set("view engine", "ejs");

app.get("/", function (req, res) {
  res.sendFile(__dirname + "/htmlpage.html");
});

cronJobs();
tickerQueueProcessor();
initializeSocketsForOpenOrders();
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
