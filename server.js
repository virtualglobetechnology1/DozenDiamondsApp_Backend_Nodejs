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
const selectedStocksWss = new WebSocket.Server({ noServer: true });
const ddStockTableWs = new WebSocket.Server({ noServer: true });
const genericWs = new WebSocket.Server({ noServer: true });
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
const { workflows } = require("googleapis/build/src/apis/workflows");
const {
  ddStockWebSocket,
  genericWebSocket,
} = require("./controllers/websocket/internalWebSocketController");

const port = process.env.PORT || 3000;

app.use("/api/v1", router);
app.use("/user", userRoute);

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
}, 1 * 60 * 60 * 1000);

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
}, 1 * 60 * 60 * 10000);

app.set("view engine", "ejs");

app.get("/", function (req, res) {
  res.sendFile(__dirname + "/htmlpage.html");
});

wss.on("connection", (socket, req, res) => {
  console.log("WebSocket client connected.");

  const queryParams = url.parse(req.url, true).query;

  const userId = queryParams.userId;
  console.log("userId", userId);

  socket.on("message", async (message) => {
    const messageStr = message.toString();
    console.log("Received:", messageStr);

    if (messageStr !== "pong") {
      try {
        const sanitizedMessageStr = messageStr
          .replace(/'/g, '"')
          .replace(/"\s*"/g, "");

        const messageObj = JSON.parse(sanitizedMessageStr);
        console.log("messageObj:", messageObj);

        const tokenInt = parseInt(messageObj.token);
        console.log("token-id:", tokenInt);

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

          await handleSimulationPaper(userId, "REALTIME-PAPER", tokenInt, res);
        } else {
          console.log("No price change detected.");
        }
      } catch (err) {
        console.error("Failed to process message:", messageStr, err);
      }
    }
  });

  socket.on("close", () => {
    console.log("WebSocket client disconnected.");
  });
});

ddStockTableWs.on("connection", async (socket, req) => {
  const params = new URLSearchParams(req.url.split("?")[1]);
  const userId = params.get("userId");
  socket.userId = userId;
  console.log(`Client with userId ${userId} connected.`);
  ddStockWebSocket(userId, ddStockTableWs);
  const intervalId = setInterval(() => {
    ddStockWebSocket(userId, ddStockTableWs);
  }, 5000);
  // Handle messages received from the client
  socket.on("message", (message, isBinary) => {
    ddStockTableWs.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message, { binary: isBinary });
      }
    });
    console.log(`Received message from userId ${userId}: ${message}`);
    socket.send(`Echo from server: ${message}`);
  });

  // Handle socket disconnection
  socket.on("close", () => {
    console.log(`Client with userId ${userId} disconnected.`);
  });

  // Handle socket errors
  socket.on("error", (error) => {
    console.error(`WebSocket error for userId ${userId}: ${error}`);
  });
});

selectedStocksWss.on("connection", async (socket, req) => {
  const params = new URLSearchParams(req.url.split("?")[1]);
  console.log(`here is the params ${params}`);
  const userId = params.get("userId");
  console.log(`here is the id ${userId}`);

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

genericWs.on("connection", async (socket, req) => {
  const params = new URLSearchParams(req.url.split("?")[1]);
  const userId = params.get("userId");
  socket.userId = userId;
  const intervalId = setInterval(() => {
    genericWebSocket(userId, genericWs);
  }, 5000);
});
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
  } else if (pathname == "/ddStockTable") {
    ddStockTableWs.handleUpgrade(request, socket, head, (ws) => {
      ddStockTableWs.emit("connection", ws, request);
    });
  } else if (pathname == "/generic") {
    genericWs.handleUpgrade(request, socket, head, (ws) => {
      genericWs.emit("connection", ws, request);
    });
  } else {
    socket.destroy();
  }
});

server.listen(port, "0.0.0.0", function () {
  console.log(`Node app is running on ${port}`);
});

module.exports = { app, genericWs };
