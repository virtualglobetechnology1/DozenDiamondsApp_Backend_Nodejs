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
const WebSocket = require('ws');
dotenv.config();
const app = express();
// app.set('trust proxy', true);
const server = http.createServer(
  app
);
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
const { handlePracticeMarket } = require("./controllers/ladder/ladderPracticeMarketMethods");
const { handleWebsocket } = require("./controllers/websocket/websocketController");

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

wss.on('connection', (socket) => {
  console.log('WebSocket client connected.');

  // Example data for continuous updates
  const generateRandomData = () => ({
    subscription_mode: '1',
    exchange_type: '3',
    token: '543320',
    sequence_number: Math.floor(Math.random() * 10000000).toString(),
    exchange_timestamp: Date.now().toString(),
    last_traded_price: (Math.random() * 100000).toFixed(2).toString(), // Random price in paisa
  });

  // Send updates continuously every 2 seconds
  const intervalId = setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) {
      const data = generateRandomData();
      socket.send(JSON.stringify(data));
    }
  }, 2000);

  // Handle incoming messages from WebSocket clients
  socket.on('message', (message) => {
    const messageStr = message.toString();
    console.log('Received:', messageStr);

    // Parse the message
    let data;
    try {
      data = JSON.parse(messageStr);
    } catch (error) {
      socket.send(JSON.stringify({ error: 'Invalid JSON format' }));
      return;
    }

    // Validate the required fields
    if (data && data.token && data.last_traded_price) {
      // Create a response object
      const response = {
        subscription_mode: data.subscription_mode || '1',
        exchange_type: data.exchange_type || '3',
        token: data.token,
        sequence_number: data.sequence_number || '00000000',
        exchange_timestamp: data.exchange_timestamp || Date.now().toString(),
        last_traded_price: data.last_traded_price.toString() // Ensure it's in string format
      };

      // Send the response back to the client
      socket.send(JSON.stringify(response));
    } else {
      // Send an error response if required fields are missing
      socket.send(JSON.stringify({ error: 'Missing required fields: token or last_traded_price' }));
    }
  });

  // Handle WebSocket disconnection
  socket.on('close', () => {
    console.log('WebSocket client disconnected.');
    // clearInterval(intervalId);
  });
});
// Configure `/selected-stocks` WebSocket
selectedStocksWss.on('connection', async (socket, req) => {
  const params = new URLSearchParams(req.url.split('?')[1]);
  const userId = params.get('userId');

  if (!userId) {
    socket.send(JSON.stringify({
      status: false, message: "userId is required",
      error: {
        description: "userId is required in params",
        suggestion:
          "Ensure that the userId includes trade information or contact support for assistance.",
      }, error: ''
    }));
    socket.close();
    return;
  }


  //hit angel one broker websocket
  await handleWebsocket(userId, true, socket)


  console.log(`WebSocket client connected to /selected-stocks with userId: ${userId}`);

  socket.on('message', (message) => {
    console.log(`Received message on /selected-stocks: ${message}`);
    socket.send(`Echo from /selected-stocks: ${message}`);
  });

  socket.on('close', async () => {
    await handleWebsocket(userId, false)
    console.log(`WebSocket client disconnected from /selected-stocks with userId: ${userId}`);

  });
});

// Handle HTTP server upgrade for WebSocket connections
// HTTP server upgrade handler
server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;

  if (pathname === '/') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else if (pathname === '/selected-stocks') {
    selectedStocksWss.handleUpgrade(request, socket, head, (ws) => {
      selectedStocksWss.emit('connection', ws, request);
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
