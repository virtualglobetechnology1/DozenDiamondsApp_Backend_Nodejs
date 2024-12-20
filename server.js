url = require("url");

const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
// const admin = require("firebase-admin");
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
const { generateSmartApiToken } = require("./controllers/corn-scheduler/corn");
const { errorLogger } = require("./controllers/logs/errorLogger");
const WebSocket = require("ws");
// Add this logging code here
const fs = require("fs");
const path = require("path");
const util = require("util");
dotenv.config();
const app = express();
// app.set('trust proxy', true);
const server = http.createServer(app);
const wss = new WebSocket.Server({ noServer: true }); // Main WebSocket ("/")
const selectedStocksWss = new WebSocket.Server({ noServer: true }); // "/selected-stocks"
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
    //    origin: ["https://uatddweb.virtualglobetechnology.com","https://dozendiamonds.com"],
    //    origin: "http://localhost:54026",
    //    origin: "https://dozendiamonds.com",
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
// console.log(JSON.stringify(swagerSpecs, null, 2));
//middleware for incoming request handler
app.use((req, res, next) => {
  errorLogger.info(`Incoming request: ${req.method} ${req.url}`);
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

app.use("/api/v1", router);
app.use("/user", userRoute);

// Error-handling middleware
app.use((err, req, res, next) => {
  errorLogger.error(`Error: ${err.message}`);
  errorResponse(res, 500);
});
app.use((req, res, next) => {
  return res.status(429).send("To Many Requests");
});

// adding Helmet to enhance your Rest API's security
app.use(helmet());
setInterval(() => {
  cronScheduler();
  console.log("1-hour completed");
}, 1 * 60 * 60 * 1000);
// using bodyParser to parse JSON bodies into JS objects

// adding morgan to log HTTP requests
app.use(morgan("combined"));

app.use(bodyParser.json());
app.use(
  bodyParser.urlencoded({
    extended: true,
  })
);

// // Define the file where logs will be stored
// const logFile = path.join(__dirname, 'application.log');

// // Create a writable stream
// const logStream = fs.createWriteStream(logFile, { flags: 'a' }); // 'a' appends to the file

// // Save references to the original console methods
// const originalLog = console.log;
// const originalError = console.error;

// // Function to format arguments for logging
// function formatArgs(args) {
//   return args.map(arg =>
//     typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg
//   ).join(' ');
// }

// // Override console.log
// console.log = function (...args) {
//   const logMessage = `[LOG] ${new Date().toISOString()} - ${formatArgs(args)}\n`;
//   logStream.write(logMessage); // Write to file
//   originalLog.apply(console, args); // Optionally log to terminal
// };

// // Override console.error
// console.error = function (...args) {
//   const errorMessage = `[ERROR] ${new Date().toISOString()} - ${formatArgs(args)}\n`;
//   logStream.write(errorMessage); // Write to file
//   originalError.apply(console, args); // Optionally log to terminal
// };

// // Example usage
// console.log('currentTradingMode', { trading_mode: 'SIMULATION-PAPER' });
// console.error('An error occurred', { errorCode: 123, description: 'Invalid input' });

setInterval(async () => {
  let newToken = await generateSmartApiToken();

  //write in file
  if (newToken == false) {
    newToken = await generateSmartApiToken();
  }
  if (newToken == "undefined") {
    newToken = await generateSmartApiToken();
  }
  // console.log("1-hour completed");
}, 1 * 60 * 60 * 10000);

app.set("view engine", "ejs");

app.get("/", function (req, res) {
  res.sendFile(__dirname + "/htmlpage.html");
});

wss.on("connection", (socket, req, res) => {
  console.log("WebSocket client connected.");

  // Parse the URL to extract query parameters
  const queryParams = url.parse(req.url, true).query;

  // Access the userId parameter
  const userId = queryParams.userId;
  console.log("userId", userId);
  // Example data for continuous updates
  // const generateRandomData = () => ({
  //   subscription_mode: '1',
  //   exchange_type: '3',
  //   token: '543320',
  //   sequence_number: Math.floor(Math.random() * 10000000).toString(),
  //   exchange_timestamp: Date.now().toString(),
  //   last_traded_price: (Math.random() * 100000).toFixed(2).toString(), // Random price in paisa
  // });

  // Send updates continuously every 2 seconds
  // const intervalId = setInterval(() => {
  // if (socket.readyState === WebSocket.OPEN) {
  //   // const data = generateRandomData();
  //   socket.send(JSON.stringify(data));
  // }
  // }, 2000);

  // Handle incoming messages from WebSocket clients
  socket.on("message", async (message) => {
    const messageStr = message.toString();
    console.log("Received:", messageStr);

    if (messageStr !== "pong") {
      try {
        // Preprocess the message to fix single quotes and extra quotes
        const sanitizedMessageStr = messageStr
          .replace(/'/g, '"')
          .replace(/"\s*"/g, "");

        // Parse the sanitized JSON string
        const messageObj = JSON.parse(sanitizedMessageStr);
        console.log("messageObj:", messageObj);

        const tokenInt = parseInt(messageObj.token);
        console.log("token-id:", tokenInt);

        // Your remaining logic here...
        const lastTradedPrice =
          convertToCurrency(messageObj.last_traded_price) / 100;
        const stock = await dd_selected_stocks.findOne({
          where: {
            ss_reg_id: userId,
            ss_security_code: tokenInt,
            ss_removed: 0,
          },
          attributes: [
            "ss_ltp_provided_by_broker",
            "ss_security_code",
            "ss_ticker_id",
          ],
          raw: true,
        });

        console.log("stock-->", stock);
        console.log(
          "isPriceChange",
          stock.ss_ltp_provided_by_broker,
          lastTradedPrice,
          convertToCurrency(stock.ss_ltp_provided_by_broker) != lastTradedPrice
        );

        if (
          stock &&
          convertToCurrency(stock.ss_ltp_provided_by_broker) != lastTradedPrice
        ) {
          const isPriceUpdatedInDb = await dd_selected_stocks.update(
            { ss_ltp_provided_by_broker: lastTradedPrice },
            {
              where: {
                ss_reg_id: userId,
                ss_security_code: tokenInt,
                ss_removed: 0,
              },
            }
          );

          const isRealPriceUpdatedInDb = await dd_stock.update(
            { ticker_price: lastTradedPrice },
            { where: { ticker_id: stock.ss_ticker_id } }
          );

          console.log(
            "isPriceUpdatedInDb:",
            isPriceUpdatedInDb,
            isRealPriceUpdatedInDb
          );
          console.log("Price updated to:", lastTradedPrice);

          // Logging changes
          const logEntry = {
            timestamp: new Date().toISOString(),
            subscription_mode: messageObj.subscription_mode,
            exchange_type: messageObj.exchange_type,
            token: tokenInt,
            sequence_number: messageObj.sequence_number,
            exchange_timestamp: messageObj.exchange_timestamp,
            last_traded_price: lastTradedPrice,
          };

          const logFilePath = path.join(__dirname, "price_change_logs.log");
          fs.appendFileSync(
            logFilePath,
            JSON.stringify(logEntry, null, 2) + ",\n",
            "utf8"
          );
          console.log("Logged price change:", logEntry);

          // Call your function
          await handleSimulationPaper(userId, "REALTIME-PAPER", tokenInt, res);
        } else {
          console.log("No price change detected.");
        }
      } catch (err) {
        console.error("Failed to process message:", messageStr, err);
      }
    }
  });

  // Handle WebSocket disconnection
  socket.on("close", () => {
    console.log("WebSocket client disconnected.");
    // clearInterval(intervalId);
  });
});
// Configure `/selected-stocks` WebSocket
selectedStocksWss.on("connection", async (socket, req) => {
  const params = new URLSearchParams(req.url.split("?")[1]);

  // if (!userId) {
  //   socket.send(
  //     JSON.stringify({
  //       status: false,
  //       message: "userId is required",
  //       error: {
  //         description: "userId is required in params",
  //         suggestion:
  //           "Ensure that the userId includes trade information or contact support for assistance.",
  //       },
  //       error: "",
  //     })
  //   );
  //   socket.close();
  //   return;
  // }

  //hit angel one broker websocket
  await handleWebsocket(null, true, socket);

  console.log(`WebSocket client connected to /selected-stocks with userId:`);

  socket.on("message", (message) => {
    console.log(`Received message on /selected-stocks: ${message}`);
    socket.send(`Echo from /selected-stocks: ${message}`);
  });

  socket.on("close", async () => {
    await handleWebsocket(null, false);
    console.log(
      `WebSocket client disconnected from /selected-stocks with userId:`
    );
  });
});

// Handle HTTP server upgrade for WebSocket connections
// HTTP server upgrade handler
server.on("upgrade", (request, socket, head) => {
  const pathname = new URL(request.url, `http://${request.headers.host}`)
    .pathname;

  if (pathname === "/") {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  } else if (pathname === "/selected-stocks") {
    selectedStocksWss.handleUpgrade(request, socket, head, (ws) => {
      selectedStocksWss.emit("connection", ws, request);
    });
  } else {
    // Destroy the socket for unmatched paths
    socket.destroy();
  }
});

// set port
server.listen(3000, "0.0.0.0", function () {
  console.log("Node app is running on port 3000");
});

module.exports = app;
