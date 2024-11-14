url = require("url");
const axios = require("axios");
var XMLHttpRequest = require("xhr2");
const express = require("express");
const bcrypt = require("bcrypt");
const bodyParser = require("body-parser");
const cors = require("cors");
// const admin = require("firebase-admin");
const helmet = require("helmet");
const morgan = require("morgan");
var mysql = require("mysql");
const fyers = require("fyers-api-v2");
const dotenv = require("dotenv");
const jwt = require("jsonwebtoken");
const auth = require("./auth");
const token = require("./token");
var http = require("http");
var https = require("https");
var url = require("url");
var fs = require("fs");
const webSocket = require("ws");
const path = require("path");
const {
  listOfTokenSymbolsInUserDraft,
} = require("./controllers/user/userController");
// const {
//   checkOrderStatus,
// } = require("./controllers/trad/smartApiTradeController");

//smart apis
const {
  SmartAPI,
  WebSocket,
  WebSocketClient,
  WebSocketV2,
} = require("smartapi-javascript");
const { TOTP } = require("totp-generator");
let smart_api = new SmartAPI({
  api_key: "1eJAppsH", // PROVIDE YOUR API KEY HERE
  // OPTIONAL : If user has valid access token and refresh token then it can be directly passed to the constructor.
  // access_token: "YOUR_ACCESS_TOKEN",
  // refresh_token: "YOUR_REFRESH_TOKEN"
});

const multer = require("multer");
var responseTime = require("response-time");
global.__basedir = __dirname;

const port = process.env.PORT || process.env.API_PORT;
const { isEmptyOrSpaces, validateEmail } = require("./helpers/generalHelper");
const { swagerSpecs, swaggerUIExpress } = require("./swagger");
const session = require("express-session");
const rateLimit = require("express-rate-limit");
const socketIO = require("socket.io");
const socketioJwt = require("socketio-jwt");
const compression = require("compression");
const { generateSmartApiToken } = require("./controllers/corn-scheduler/corn");
const { errorLogger } = require("./controllers/logs/errorLogger");
dotenv.config();
const app = express();
// app.set('trust proxy', true);
const server = http.createServer(
  // {
  //   key: fs.readFileSync(
  //     "/etc/letsencrypt/live/https://uatdd.virtualglobetechnology.com/privkey.pem"
  //   ),
  //   cert: fs.readFileSync(
  //     "/etc/letsencrypt/live/https://uatdd.virtualglobetechnology.com/cert.pem"
  //   ),
  //   ca: fs.readFileSync(
  //     "/etc/letsencrypt/live/https://uatdd.virtualglobetechnology.com/chain.pem"
  //   ),
  //   requestCert: false,
  //   rejectUnauthorized: false,
  // },
  app
);
const io = socketIO(server, {
  transports: ["websocket"],
  allowEIO3: true,
});
io.sockets.setMaxListeners(15);
const secretKey =
  "5+5`3LaZLjE[>nBq10tLcZ-{?/HlG]:uJZZ[A@LJZ/q+BcG^bBMtA(POv!}l2IohUBB/,%tNMep=B5]6GMLi:uJ}Bpm89`/FRlPG)Q8;K)~`:gI+I?";
const { useTreblle } = require("treblle");
const node_cron = require("node-cron");
const { cronScheduler } = require("./helpers/crone");
app.use(express.json());
// const wss = new webSocket.Server({ noServer: true });
// app.use(limiter);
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
// const { userSettingRoutes } = require("./routes/user/userSettingRoutes");
// const { stockRoute } = require("./routes/stocks/stocksRoute");
// const { ladderRouter } = require("./routes/ladder/ladderRoutes");

// const {
//   selectedStockRouter,
// } = require("./routes/selectedStocks/selectedStocksRouter");
const { router } = require("./routes/v1/route");
const { errorResponse } = require("./controllers/errorhandler/responseHandler");

app.use("/api/v1", router);
app.use("/user", userRoute);

// app.use("/", pushNotificationRouter);
// app.use("/", selectedStockRouter);

// Route to get all data
// app.use('/api/data', historicalDataRouter);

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

// node_cron.schedule("* */1 * * *", async () => {

//   console.log("newToken", newToken);
// });
// default route
app.set("view engine", "ejs");

var dbConn = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: "dozen_diamonds",
});
// connect to database
// dbConn.connect();

app.get("/", function (req, res) {
  res.sendFile(__dirname + "/htmlpage.html");
});

// io.use(
//   socketioJwt.authorize({
//     secret:
//       "5+5`3LaZLjE[>nBq10tLcZ-{?/HlG]:uJZZ[A@LJZ/q+BcG^bBMtA(POv!}l2IohUBB/,%tNMep=B5]6GMLi:uJ}Bpm89`/FRlPG)Q8;K)~`:gI+I?",
//     handshake: true,
//   })
// );

// io.use((socket, next) => {
//   const user = socket.handshake.headers;
//   if (user.access_token === secretKey) {
//     return next(); // Authentication passed, allow connection
//   } else {
//     return next(new Error("Authentication failed")); // Authentication failed
//   }
// });
//
io.on("connection", (socket) => {
  console.log("Client connected");

  // console.log("socket", socket);
  const user = socket.handshake.headers;
  console.log("Authenticated user:", user.access_token);
  const userId = socket.handshake.query.userId;
  console.log("userId user:", userId);

  socket.on("tick", (data) => {
    // console.log("Received tick event:");
    // console.log("User ID (from params):", user.userId);

    console.log("Data (from body):", data);

    const token = TOTP.generate("GR5YYZHP2HBEVJ3Q2S4NMNYU2Y");

    // console.log("token", token);
    smart_api
      .generateSession("P481181", "2023", `${token.otp}`) //GR5YYZHP2HBEVJ3Q2S4NMNYU2Y
      .then((data) => {
        // console.log(data);
        return data;
      })
      .then(async (data) => {
        // console.log("data==>", data);
        const jwtToken = data.data.jwtToken;
        const refreshToken = data.data.refreshToken;
        const feedToken = data.data.feedToken;
        // console.log(typeof jwtToken, typeof refreshToken, typeof feedToken);
        console.log(feedToken);
        const listOfTokenSymbolsInDraft = await listOfTokenSymbolsInUserDraft(
          parseInt(userId)
        );
        let stockDraft = listOfTokenSymbolsInDraft.draft;
        // console.log("stockDraft", stockDraft);
        let web_socket = new WebSocketV2({
          jwttoken: `${jwtToken}`,
          apikey: "1eJAppsH",
          clientcode: "P481181",
          feedtype: `${feedToken}`,
          // feedtype: `order_feed`,
        });

        web_socket.connect().then((res) => {
          let json_req = {
            correlationID: "abc123",
            action: 1,
            mode: 1,
            exchangeType: 3,
            // tokens: ["501301"],
            tokens: listOfTokenSymbolsInDraft.tokenSymbolList,
            // params: {
            //   tokenList: [
            //     {
            //       exchangeType: 1,
            //
            //     },
            //   ],
            // },
          };

          web_socket.fetchData(json_req);

          web_socket.on("tick", receiveTick);

          // console.log("receiveTickll", receiveTick);

          async function receiveTick(data) {
            // console.log("receiveTick:::::", data);
            // web_socket.send(data);

            if (data != "pong") {
              // let foundObject = stockDraft.find(
              //   (items) => items.ticker_security_code == parseInt(data.token)
              // );
              // console.log(foundObject);
              // if (foundObject) {
              //   foundObject.stock_current_price = parseFloat(
              //     parseInt(data.last_traded_price) / 100
              //   );
              // }
              let temp = data;
              let openOrder = data;
              temp.stock_current_price = data.last_traded_price;
              temp.ticker_security_code = data.token;

              // openOrder.drf_stock_current_price =
              //   parseFloat(data.last_traded_price) / 100;
              // openOrder.security_code = data.token;

              // await openOrderByCurrentPrice([openOrder], userId);

              if (data.exchange_type == "3") {
                temp.ticker_exchange = "BSE";
              }
              delete temp.exchange_type;
              // delete temp.token;
              delete temp.subscription_mode;
              delete temp.sequence_number;
              // delete temp.last_traded_price;
              // temp.ticker_exchange = "BSE";
              // temp.ticker = "08ADD";
              // console.log(temp);
              // console.log(data);

              socket.emit("tick", temp);
            }

            // console.info("receiveTick", data);
            // console.log("receiveTick:::::", data.msg);
            socket.on("disconnect", () => {
              // let web_socket = new WebSocketV2({
              //   jwttoken: `${jwtToken}`,
              //   apikey: "1eJAppsH",
              //   clientcode: "P481181",
              //   feedtype: `${feedToken}`,
              // });

              web_socket.close();
              console.log("socket.io connection is closed");
            });
          }
        });
      })

      .catch((err) => {
        console.log(err);
      });

    socket.on("disconnect", () => {
      // let web_socket = new WebSocketV2({
      //   jwttoken: `${jwtToken}`,
      //   apikey: "1eJAppsH",
      //   clientcode: "P481181",
      //   feedtype: `${feedToken}`,
      // });
      // web_socket.close();
      console.log("socket.io connection is closed");
    });
  });
});

//checking order status

// setInterval(() => checkOrderStatus(), 10000);

// server.on("upgrade", (request, socket, head) => {
//   wss.handleUpgrade(request, socket, head, (ws) => {
//     wss.emit("connection", ws, request);
//   });
// });

// wss.on("connection", (ws) => {
//   console.log("Client connected");
//   ws.on("message", async (message) => {
//     // const message = data instanceof Buffer ? data.toString() : data;
//     console.log("message from web-socket", message.toString());
//     const token = TOTP.generate("GR5YYZHP2HBEVJ3Q2S4NMNYU2Y");

//     // console.log("token", token);
//     smart_api
//       .generateSession("P481181", "2023", `${token.otp}`) //GR5YYZHP2HBEVJ3Q2S4NMNYU2Y
//       .then((data) => {
//         // console.log(data);
//         return data;
//       })
//       .then(async (data) => {
//         console.log("data==>", data);
//         const jwtToken = data.data.jwtToken;
//         const refreshToken = data.data.refreshToken;
//         const feedToken = data.data.feedToken;
//         // console.log(typeof jwtToken, typeof refreshToken, typeof feedToken);
//         const listOfTokenSymbolsInDraft = await listOfTokenSymbolsInUserDraft(
//           214
//         );
//         let web_socket = new WebSocketV2({
//           jwttoken: `${jwtToken}`,
//           apikey: "1eJAppsH",
//           clientcode: "P481181",
//           feedtype: `${feedToken}`,
//         });

//         web_socket.connect().then((res) => {
//           let json_req = {
//             correlationID: "abc123",
//             action: 1,
//             mode: 1,
//             exchangeType: 3,
//             tokens: listOfTokenSymbolsInDraft,
//             // params: {
//             //   tokenList: [
//             //     {
//             //       exchangeType: 1,
//             //
//             //     },
//             //   ],
//             // },
//           };

//           web_socket.fetchData(json_req);

//           web_socket.on("tick", receiveTick);

//           // console.log("receiveTickll", receiveTick);

//           async function receiveTick(data) {
//             console.log("receiveTick:::::", data);

//             ws.send(JSON.stringify(data));
//             // web_socket.send(data);
//             // console.info("receiveTick", data);
//             // console.log("receiveTick:::::", data.msg);
//           }
//         });
//       })

//       .catch((err) => {
//         console.log(err);
//       });
// setInterval(() => {
//   const data = getRefreshJwtAndFeedTokens();

//   console.log(data);
//   ws.send(`${data}`);
//   console.log("1 sec completed");
// }, 1 * 100);

// const result = await sendMessage(message.toString().toLocaleLowerCase());
// });

//   ws.on("close", () => {
//     console.log("web-socket connection is closed");
//   });
// });

// app.post('/users', auth,function (req, res) {
//   dbConn.query('SELECT * FROM dd_registrations', function (error, results, fields) {
//   if (error) throw error;
//   if(results == '')
//   {
//     return res.send({ error: true, data: results, message: 'User details not found.' });
//   }
//   else
//   {
//     return res.send({ error: false, data: results, message: 'User list .' });
//   }

//   });
//   });
// Retrieve user with id
// app.post('/user/:id', function (req, res)
// app.post('/user/', auth, function (req, res) {
// // let userId = req.params.id;
// let userId = req.body.userId;
// if (!userId) {
// return res.status(400).send({ error: true, message: 'Please provide user id' });
// }
// dbConn.query('SELECT * FROM dd_registrations where reg_id=?', userId, function (error, results, fields) {
// if (error) throw error;
// if(results == '')
// {
//   return res.send({ error: true, data: results, message: 'User details not found.' });
// }
// else
// {
//   return res.send({ error: false, data: results[0], message: 'User Details.' });
// }
// });
// });

app.post("/login", (req, res) => {
  fyers.setAppId("W999KIIW5Z-100");
  fyers.setRedirectUrl("http://localhost:3000/dozendiamonds/");
  var theUrl = fyers.generateAuthCode();
  res.redirect(
    "https://api.fyers.in/api/v2/generate-authcode?client_id=W999KIIW5Z-100&redirect_uri=http://localhost:3000/dozendiamonds/&response_type=code&state=sample_state"
  );
});

/*app.get('/dozendiamonds', function (req, res) {  
  var authCode = req.query.auth_code; 
  var axios = require('axios');
  var data = JSON.stringify({
    "grant_type": "authorization_code",
    "appIdHash": "ca181afc871aae4a0757e3fe2149097481ad7e2d4bde37f7d43b3b334adcd713",
    "code": authCode
  }); 
  var config = {
    method: 'post',
    url: 'https://api.fyers.in/api/v2/validate-authcode',
    headers: { 
      'Content-Type': 'application/json'
    },
    data : data
  }; 
  axios(config)
  .then(function (response) { 
   accessToken = response.data.access_token;   
    var axios = require('axios');
    var kbkjhkhjkh = 'W999KIIW5Z-100:'+accessToken;
      var config2 = {
        method: 'get',
        url: 'https://api.fyers.in/data-rest/v2/history/?symbol=NSE:SBIN-EQ&resolution=30&date_format=1&range_from=2021-01-01&range_to=2021-01-02&cont_flag=1',
        headers: { 
          'Authorization': kbkjhkhjkh
        }
      }; 
      axios(config2)
      .then(function (response2) {
        console.log(JSON.stringify(response2.data));  
        data5  = JSON.stringify(response2.data); 
        res.render('redirectpage', { title: 'Hey', message: data5});
      })
      .catch(function (error2) {  
       console.log(error2); 
      }); 
  })
  .catch(function (error) {
    console.log(error);
  }); 
});*/

app.get("/dozendiamonds", function (req, res) {
  var authCode = req.query.auth_code;
  var axios = require("axios");
  var data = JSON.stringify({
    grant_type: "authorization_code",
    appIdHash:
      "ca181afc871aae4a0757e3fe2149097481ad7e2d4bde37f7d43b3b334adcd713",
    code: authCode,
  });
  var config = {
    method: "post",
    url: "https://api.fyers.in/api/v2/validate-authcode",
    headers: {
      "Content-Type": "application/json",
    },
    data: data,
  };
  axios(config)
    .then(function (response) {
      accessToken = response.data.access_token;
      var axios = require("axios");
      var kbkjhkhjkh = "W999KIIW5Z-100:" + accessToken;
      var config2 = {
        method: "get",
        url: "https://api.fyers.in/data-rest/v2/history/?symbol=NSE:SBIN-EQ&resolution=30&date_format=1&range_from=2021-01-01&range_to=2021-01-02&cont_flag=1",
        headers: {
          Authorization: kbkjhkhjkh,
        },
      };
      axios(config2)
        .then(function (response2) {
          console.log(JSON.stringify(response2.data));
          data5 = JSON.stringify(response2.data);
          res.render("redirectpage", { title: "Hey", message: data5 });
        })
        .catch(function (error2) {
          console.log(error2);
        });
    })
    .catch(function (error) {
      console.log(error);
    });
});

app.post("/user/funds/", auth, function (req, res) {
  // let userId = req.params.id;
  let userId = req.body.userId;
  if (!userId) {
    return res
      .status(400)
      .send({ error: true, message: "Please provide user id" });
  } else {
    let responseMsg = checkTokenStatus(userId);
    console.log(responseMsg);
  }
});

function checkTokenStatus(userId) {
  dbConn.query(
    "SELECT * FROM dd_registrations where reg_id=?",
    userId,
    function (error, results, fields) {
      if (error) throw error;
      var yuiti = "";
      if (results == "") {
        yuiti = "hello";
      } else {
        yuiti = "BYEHGE";
      }
    }
  );

  return yuiti;
}

// app.post('/user/login/',auth, (req, res) => {
//   res.send(
//     {
//       error:false,
//       message:"Api working"
//     }
//   );
// });

// app.post("/user/generateToken", async (req, res) => {
//   // Validate User Here
//   // Then generate JWT Token
//   let clientID = req.body.clientID;
//   let secretKey = req.body.secretKey;
//   if (
//     clientID == process.env.CLIENT_ID &&
//     secretKey == process.env.JWT_SECRET_KEY
//   ) {
//     let jwtSecretKey = process.env.JWT_SECRET_KEY;
//     let data = {
//       time: Date(),
//       // userId: 12,
//     };
//     let expireTimePeriod = {
//       expiresIn: "3000s",
//       algorithm: "HS512",
//     };
//     const token = jwt.sign(data, jwtSecretKey, expireTimePeriod);
//     return res.status(200).send({ status: true, token: token });
//     // res.send(token);
//   } else {
//     return res.status(200).send({
//       error: true,
//       message: "Invalid client id & secret key has been found !",
//     });
//   }
// });

// app.post("/user/validateToken", (req, res) => {
//   // Tokens are generally passed in the header of the request
//   // Due to security reasons.

//   /* let tokenHeaderKey = process.env.TOKEN_HEADER_KEY; */
//   let jwtSecretKey = process.env.JWT_SECRET_KEY;

//   try {
//       //const token = req.header(tokenHeaderKey);
//       // const  token = req.headers.authorization;
//       const  token = req.headers.authorization;
//       const verified = jwt.verify(token, jwtSecretKey);
//       if(verified){
//         //return res.send("200");
//         return res.send("Successfully Verified");
//       }else{
//           // Access Denied
//           return res.status(401).send(error);
//       }
//   } catch (error) {
//       // Access Denied
//       return res.status(200).send(error);
//   }
// });

// const server = http.createServer(app);
// const io = require("socket.io")(server);

// const fyers = require("fyers-api-v2");
// fyers.setAppId('8K688MWL69-100');
// fyers.setAccessToken('eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJhcGkuZnllcnMuaW4iLCJpYXQiOjE2NzYyNjc1NTksImV4cCI6MTY3NjMzNDYzOSwibmJmIjoxNjc2MjY3NTU5LCJhdWQiOlsieDowIiwieDoxIiwieDoyIiwiZDoxIiwiZDoyIiwieDoxIiwieDowIl0sInN1YiI6ImFjY2Vzc190b2tlbiIsImF0X2hhc2giOiJnQUFBQUFCajZkQW5tekcyYjdTeEo2R3BSRUFTb3VRR3Vkb1JvS3l0TEdyaXA5dHBuYkNNVmtfR1Nlb0VfTDNiNjFNNWJhZkhMbzFnV0hYM2FPU2t4THhybWw4dUs2ei0wZkFhMC1IWmJmWDRST3RxdXlPaWVVUT0iLCJkaXNwbGF5X25hbWUiOiJUVVNIQVIgVklSRU5EUkEgS0FSQURFIiwib21zIjpudWxsLCJmeV9pZCI6IlhUMDczNTAiLCJhcHBUeXBlIjoxMDAsInBvYV9mbGFnIjoiTiJ9.uDKLGkIEvXOREYFoSKlOe9bsl8piiYph0L0X7_6v8nQ');

// const dummy = {
//   "BSE:INFY*-A":{s: "ok", d: {7202: [], 7208: [{s: "ok", v: {high_price: 1552.9, prev_close_price: 1525.45, ch: 21.55, tt: 1674467441, description: "BSE:INFY*-A", short_name: "INFY*-A", exchange: "BSE", low_price: 1528.7, cmd: {c: 1547, h: 1548.5, l: 1547, o: 1547.4, t: 1674467400, v: 480, tf:"" }, original_name: "BSE:INFY*-A", chp: 1.41, open_price: 1534, lp: 1547, symbol: "BSE:INFY*-A", LTQ: 135, L2_LTT: 1674447637, ATP: 0, volume: 163258, tot_buy: 426602, tot_sell: 47429, bid: 1547.2, ask: 1547.6, spread: 0.3999999999998636, marketStat: 2}, n : "BSE:INFY*-A", fy: 1210000000500209, fycode: 7208}], 31038: []}},
// "BSE:ITC-A":{s: "ok", d: {7202: [], 7208: [{s: "ok", v: {high_price: 337.9, prev_close_price: 334.7, ch: 3.2, tt: 1674467067, description: "BSE:ITC-A", short_name: "ITC-A", exchange: "BSE", low_price: 333, cmd: {c: 337.9, h: 337.9, l: 337.65, o: 337.65, t: 1674467040, v: 224, tf:"" }, original_name: "BSE:ITC-A", chp: 0.96, open_price: 334.75, lp: 337.9, symbol: "BSE:ITC-A", LTQ: 7, L2_LTT: 1674447251, ATP: 0, volume: 316141, tot_buy: 151104, tot_sell: 215592, bid: 337.85, ask: 337.9, spread: 0.049999999999954525, marketStat: 2}, n: "BSE:ITC-A", fy: 1210000000500875, fycode: 7208}], 31038: []}} ,
// "BSE:DRREDDY-A":{s: "ok", d: {7202: [], 7208: [{s: "ok", v: {high_price: 4355.1, prev_close_price: 4351.5, ch: -14.2, tt: 1674467066, description: "BSE:DRREDDY-A", short_name: "DRREDDY-A", exchange: "BSE", low_price: 4322.9, cmd: {c: 4337.3, h: 4337.3, l: 4337.3, o: 4337.3, t: 1674467040, v: 0, tf:"" }, original_name: "BSE:DRREDDY-A", chp: -0.33, open_price: 4350, lp: 4337.3, symbol: "BSE:DRREDDY-A", LTQ: 10, L2_LTT: 1674447231, ATP: 0, volume: 2586, tot_buy: 9881, tot_sell: 10263, bid: 4337.25, ask: 4341.8, spread: 4.550000000000182, marketStat: 2}, n: "BSE:DRREDDY-A", fy: 1210000000500124, fycode: 7208}], 31038: []}}
// };
// const dummy = [
//   {s: "ok", d: {7202: [], 7208: [{s: "ok", v: {high_price: 1552.9, prev_close_price: 1525.45, ch: 21.55, tt: 1674467441, description: "BSE:INFY*-A", short_name: "INFY*-A", exchange: "BSE", low_price: 1528.7, cmd: {c: 1547, h: 1548.5, l: 1547, o: 1547.4, t: 1674467400, v: 480, tf:"" }, original_name: "BSE:INFY*-A", chp: 1.41, open_price: 1534, lp: 1547, symbol: "BSE:INFY*-A", LTQ: 135, L2_LTT: 1674447637, ATP: 0, volume: 163258, tot_buy: 426602, tot_sell: 47429, bid: 1547.2, ask: 1547.6, spread: 0.3999999999998636, marketStat: 2}, n : "BSE:INFY*-A", fy: 1210000000500209, fycode: 7208}], 31038: []}},
//   {s: "ok", d: {7202: [], 7208: [{s: "ok", v: {high_price: 1552.9, prev_close_price: 1525.45, ch: 21.55, tt: 1674467441, description: "BSE:INFY*-A", short_name: "INFY*-A", exchange: "BSE", low_price: 1528.7, cmd: {c: 1547, h: 1548.5, l: 1547, o: 1547.4, t: 1674467400, v: 480, tf:"" }, original_name: "BSE:INFY*-A", chp: -2.81, open_price: 1534, lp: -2345, symbol: "BSE:INFY*-A", LTQ: 135, L2_LTT: 1674447637, ATP: 0, volume: 163258, tot_buy: 426602, tot_sell: 47429, bid: 1547.2, ask: 1547.6, spread: 0.3999999999998636, marketStat: 2}, n : "BSE:INFY*-A", fy: 1210000000500209, fycode: 7208}], 31038: []}},
//   {s: "ok", d: {7202: [], 7208: [{s: "ok", v: {high_price: 1552.9, prev_close_price: 1525.45, ch: 21.55, tt: 1674467441, description: "BSE:INFY*-A", short_name: "INFY*-A", exchange: "BSE", low_price: 1528.7, cmd: {c: 1547, h: 1548.5, l: 1547, o: 1547.4, t: 1674467400, v: 480, tf:"" }, original_name: "BSE:INFY*-A", chp: 3.92, open_price: 1534, lp: 6547, symbol: "BSE:INFY*-A", LTQ: 135, L2_LTT: 1674447637, ATP: 0, volume: 163258, tot_buy: 426602, tot_sell: 47429, bid: 1547.2, ask: 1547.6, spread: 0.3999999999998636, marketStat: 2}, n : "BSE:INFY*-A", fy: 1210000000500209, fycode: 7208}], 31038: []}},
//   {s: "ok", d: {7202: [], 7208: [{s: "ok", v: {high_price: 1552.9, prev_close_price: 1525.45, ch: 21.55, tt: 1674467441, description: "BSE:INFY*-A", short_name: "INFY*-A", exchange: "BSE", low_price: 1528.7, cmd: {c: 1547, h: 1548.5, l: 1547, o: 1547.4, t: 1674467400, v: 480, tf:"" }, original_name: "BSE:INFY*-A", chp: -4.73, open_price: 1534, lp: 4579, symbol: "BSE:INFY*-A", LTQ: 135, L2_LTT: 1674447637, ATP: 0, volume: 163258, tot_buy: 426602, tot_sell: 47429, bid: 1547.2, ask: 1547.6, spread: 0.3999999999998636, marketStat: 2}, n : "BSE:INFY*-A", fy: 1210000000500209, fycode: 7208}], 31038: []}},

// ];

// async function getQuotes(symbol,socket){
//   let quotes = new fyers.quotes()
//   let result = await quotes
//       .setSymbol(symbol)
//       .getQuotes();

//   if(result["s"] === "ok"){
//     const finalData = {"v":{
//       "ch": result["d"][0]["v"]["ch"],
//       "chp": result["d"][0]["v"]["chp"],
//       "lp": result["d"][0]["v"]["lp"]
//       }
//     };
//   console.log(result["d"][0]["v"]["original_name"]);
//   console.log(result);
//   socket.volatile.emit(result["d"][0]["v"]["original_name"],finalData);
//   }
//   }
// let i = 0;
//  function checkStock(socket,symbols){
//   // fyers.fyers_connect(symb,function(data)
//   // {
//       // console.log(reqBody);
//       // console.log(JSON.parse(data).d['7208'][0]);
//       // console.log(dummy[symbols]);
//       console.log(symbols);
//       socket.emit(`${symbols}`,dummy[i]);
//      i++;
//      if(i=== 3){
//       i = 0;
//      }
//   // });
// }

// io.on("connection", (socket)=>{
//   let subscribeStocks = [];
//         socket.on("subscribeStocks", async (symbols)=>{
//           if(subscribeStocks.length !== 0){
//             console.log("unsubscribe triggerd");
//             console.log(subscribeStocks);
//             const reqBody =
//             {
//                 symbol:subscribeStocks,
//                 dataType:'symbolUpdate'
//             }
//             await setTimeout(500);
//              fyers.fyers_unsuscribe(reqBody)
//           }
//           subscribeStocks = JSON.parse(symbols);
//           subscribeStocks.forEach(async(stock) => {

//            await getQuotes(stock,socket);
//           });

//             const reqBody =
//             {
//                 symbol: JSON.parse(symbols),
//                 dataType:'symbolUpdate'
//             }
//             await setTimeout(1500);
//             fyers.fyers_connect(reqBody,function(data)
//             {
//             // console.log(reqBody);
//             // checks socket data empty or not
//             if(JSON.parse(data)["s"] === "ok"){

//             let conditionData = JSON.parse(data).d['7208'];
//             console.log(data);
//             if(conditionData.length !== 0 && JSON.parse(data)["s"] === "ok"){
//               console.log(JSON.parse(data)["d"]["7208"][0]["v"]["original_name"]);
//               console.log(data);
//               let finalData1 = {"v":{
//                 "ch":JSON.parse(data)["d"]["7208"][0]["v"]["ch"],
//                 "chp":JSON.parse(data)["d"]["7208"][0]["v"]["chp"],
//                 "lp":JSON.parse(data)["d"]["7208"][0]["v"]["lp"],
//                 }
//               }
//               socket.volatile.emit(JSON.parse(data)["d"]["7208"][0]["v"]["original_name"],finalData1);
//             }
//           }
//           }
//          );
//         });

//         socket.on("unsubscribeStocks", (message)=>{
//           console.log(message);
//             const reqBody =
//             {
//                 symbol:subscribeStocks,
//                 dataType:'symbolUpdate'
//             }
//             fyers.fyers_unsuscribe(reqBody);
//         });

//     });
const getUserStocklist = async (userId) => {
  return await sequelizeInstance.query(
    "SELECT  dd_ticker_list.ticker, dd_ticker_list.ticker_id, dd_user_stock_draft.drf_stock_current_price FROM dd_ticker_list INNER JOIN dd_user_stock_draft ON dd_user_stock_draft.drf_user_stocks = dd_ticker_list.ticker_id WHERE dd_user_stock_draft.drf_user_reg_id = :regId",
    {
      replacements: { regId: userId },
      type: QueryTypes.SELECT,
    }
  );
};

const getStepSize = async (userId) => {
  const userStocks = await sequelizeInstance.query(
    "SELECT dd_ticker_list.ticker, dd_ticker_list.ticker_id, dd_user_stock_draft.drf_stock_current_price AS stock_current_price  FROM dd_ticker_list INNER JOIN dd_user_stock_draft ON dd_user_stock_draft.drf_user_stocks = dd_ticker_list.ticker_id WHERE dd_user_stock_draft.drf_user_reg_id = :regId",
    {
      replacements: { regId: userId },
      type: QueryTypes.SELECT,
    }
  );
  return user_ladder.findAll({
    attributes: [
      "lad_stock_name",
      "lad_step_size",
      "lad_default_buy_sell_quantity",
      "lad_initial_purchase_price",
      "lad_target_price",
      "lad_minimum_price",
    ],
    where: {
      [Op.and]: [{ lad_status: "ACTIVE" }, { user_id: userId }],
    },
  });
};
const updateStockPrice = async (userId, stockPrice, tickerId) => {
  await dd_user_stock_draft.update(
    { drf_stock_current_price: stockPrice },
    {
      where: {
        [Op.and]: [{ drf_user_reg_id: userId }, { drf_user_stocks: tickerId }],
      },
    }
  );
  return;
};
const generateLadder = (ladder) => {
  const stepSize = parseFloat(parseFloat(ladder["lad_step_size"]).toFixed(2));
  let targetPrice = parseFloat(
    parseFloat(ladder["lad_target_price"]).toFixed(2)
  );
  let minimumPrice = parseFloat(
    parseFloat(ladder["lad_minimum_price"]).toFixed(2)
  );

  const stockLadder = [];

  while (targetPrice >= minimumPrice) {
    stockLadder.push(parseFloat(parseFloat(targetPrice).toFixed(2)));
    targetPrice -= stepSize;
  }
  // console.log('test',stockLadder);
  // console.log('step',stepSize);
  return stockLadder;
};

// io.on("connection", async (socket) => {
//   let userId;
//   let userStockList;
//   const tickerIdList = [];
//   let stockCurrentPriceList = [];
//   let ladderStepSize = [];
//   let ladder = {};

//   socket.on("userLogin", async (req) => {
//     if (req !== null && req.userId !== undefined && req.userId !== null) {
//       userId = req.userId;

//       userStockList = await getUserStocklist(userId);
//       ladderStepSize = await getStepSize(userId);

//       userStockList.forEach((stock) => {
//         if (!tickerIdList.includes(stock["ticker"])) {
//           stockCurrentPriceList.push({
//             stockPrimeId: stock["ticker_id"],
//             tickerId: String(stock["ticker"]),
//             currentPrice: parseFloat(stock["drf_stock_current_price"]),
//             stepSize: 0,
//             simulate: false,
//             // nextBuy: { buyPrice: 0 },
//             // nextSell: { sellPrice: 0 }
//           });
//           tickerIdList.push(stock["ticker"]);
//         }
//       });

//       ladderStepSize.forEach((stepData) => {
//         const userLadderData = generateLadder(stepData);
//         ladder[stepData["lad_stock_name"]] = userLadderData;
//         if (tickerIdList.includes(stepData["lad_stock_name"])) {
//           stockCurrentPriceList.forEach((stock, index) => {
//             if (stepData["lad_stock_name"] === stock["tickerId"]) {
//               stockCurrentPriceList[index]["stepSize"] =
//                 stepData["lad_step_size"];
//               // stockCurrentPriceList[index]['nextBuy']['buyPrice'] = stockCurrentPriceList[index]['currentPrice'] - stepData['lad_step_size'];
//               // stockCurrentPriceList[index]['nextSell']['sellPrice'] = stockCurrentPriceList[index]['currentPrice'] + stepData['lad_step_size'];
//             }
//           });
//         }
//       });
//       // console.log(ladder);
//       // console.log(userStockList);
//       openOrderByCurrentPrice(userStockList, userId);
//       socket.emit("loginResponse", {
//         error: false,
//         message: "Login successful",
//       });
//     } else {
//       socket.emit("loginResponse", {
//         error: true,
//         message: "Login Id missing, please try again",
//       });
//     }
//   });

//   socket.on("testAllStockPriceManual", () => {
//     socket.emit("AllStockPrice", stockCurrentPriceList);
//   });

//   socket.on("getStockPriceManual", (req) => {
//     if (req !== undefined && req !== null) {
//       stockCurrentPriceList.forEach((stockObj, index) => {
//         if (stockObj["tickerId"] === req["tickerId"]) {
//           const currentPrice = parseFloat(
//             parseFloat(stockCurrentPriceList[index]["currentPrice"]).toFixed(2)
//           );
//           socket.emit(req["tickerId"], {
//             tickerId: stockCurrentPriceList[index]["tickerId"],
//             currentPrice: currentPrice,
//           });
//           socket.emit(req["tickerId"], {
//             tickerId: stockCurrentPriceList[index]["tickerId"],
//             currentPrice: stockCurrentPriceList[index]["currentPrice"],
//           });
//         }
//       });
//     }
//   });

//   socket.on("incrManualStockPrice", async (req) => {
//     if (req !== undefined && req !== null) {
//       stockCurrentPriceList.forEach(async (stockObj, index) => {
//         if (stockObj["tickerId"] === req["tickerId"]) {
//           let stepSize = stockCurrentPriceList[index]["stepSize"];
//           stockCurrentPriceList[index]["currentPrice"] += 0.1 * stepSize;
//           const currentPrice = parseFloat(
//             parseFloat(stockCurrentPriceList[index]["currentPrice"]).toFixed(2)
//           );
//           socket.emit(req["tickerId"], {
//             tickerId: stockCurrentPriceList[index]["tickerId"],
//             currentPrice: currentPrice,
//           });
//           await updateStockPrice(
//             userId,
//             currentPrice,
//             stockCurrentPriceList[index]["stockPrimeId"]
//           );

//           //for test dont delete
//           let result = {};
//           result.ticker = stockCurrentPriceList[index]["tickerId"];
//           result.drf_stock_current_price = currentPrice;
//           //console.log(result, userId)
//           openOrderByCurrentPrice([result], userId);
//         }
//       });
//     }
//   });

//   socket.on("decrManualStockPrice", (req) => {
//     if (req !== undefined && req !== null) {
//       stockCurrentPriceList.forEach(async (stockObj, index) => {
//         if (stockObj["tickerId"] === req["tickerId"]) {
//           let stepSize = stockCurrentPriceList[index]["stepSize"];
//           stockCurrentPriceList[index]["currentPrice"] -= 0.1 * stepSize;
//           const currentPrice = parseFloat(
//             parseFloat(stockCurrentPriceList[index]["currentPrice"]).toFixed(2)
//           );
//           socket.emit(req["tickerId"], {
//             tickerId: stockCurrentPriceList[index]["tickerId"],
//             currentPrice: currentPrice,
//           });
//           await updateStockPrice(
//             userId,
//             currentPrice,
//             stockCurrentPriceList[index]["stockPrimeId"]
//           );

//           //for testing dont delete
//           let result = {};
//           result.ticker = stockCurrentPriceList[index]["tickerId"];
//           result.drf_stock_current_price = currentPrice;
//           //console.log(result, userId)
//           openOrderByCurrentPrice([result], userId);
//         }
//       });
//     }
//   });
//   //<-------------------------------------------------Automated socket start------------------------------------------------------------->
//   // socket.on("increaseStockPrice", (req) => {
//   //     stockCurrentPriceList.forEach((stockObj, index) => {
//   //         if (stockObj['tickerId'] === req['tickerId']) {
//   //             let stepSize = stockCurrentPriceList[index]['stepSize'];
//   //             stockCurrentPriceList[index]['stepSize'] = stepSize < 0 ? (-1) * stepSize : stepSize;
//   //             stockCurrentPriceList[index]['simulate'] = true;
//   //         }
//   //     });
//   //     socket.emit(req['tickerId'], stockCurrentPriceList)
//   // });

//   // socket.on("decreaseStockPrice", (req) => {
//   //     stockCurrentPriceList.forEach((stockObj, index) => {
//   //         if (stockObj['tickerId'] === req['tickerId']) {
//   //             let stepSize = stockCurrentPriceList[index]['stepSize'];
//   //             stockCurrentPriceList[index]['stepSize'] = stepSize > 0 ? (-1) * stepSize : stepSize;
//   //             stockCurrentPriceList[index]['simulate'] = true;
//   //         }
//   //     });
//   //     socket.emit(req['tickerId'], stockCurrentPriceList)
//   // });

//   // socket.on("stopSimulation", (req) => {
//   //     stockCurrentPriceList.forEach((stockObj, index) => {
//   //         if (stockObj['tickerId'] === req['tickerId']) {
//   //             stockCurrentPriceList[index]['simulate'] = false;
//   //         }
//   //     });
//   //     socket.emit(req['tickerId'], stockCurrentPriceList)
//   // });

//   // setInterval(() => {
//   //     stockCurrentPriceList.forEach(async(stock, index) => {
//   //         if (stock['simulate']) {
//   //             let incrementedStockPrice = stockCurrentPriceList[index]['stepSize'] ? 0.1 * stockCurrentPriceList[index]['stepSize'] : 0;
//   //             stockCurrentPriceList[index]['currentPrice'] += incrementedStockPrice;
//   //             // await dd_user_stock_draft.update(
//   //             //     {

//   //             //     }
//   //             // );
//   //         }
//   //         socket.emit(stock['tickerId'], stock);
//   //     });
//   //     socket.emit('testOutput', stockCurrentPriceList);
//   // }, 5000);

//   // setInterval(async () => {
//   //     if (userId !== undefined && userId !== null) {
//   //         userStockList = await getUserStocklist(userId);
//   //         ladderStepSize = await getStepSize(userId);
//   //         userStockList.forEach((stock) => {
//   //             if (!tickerIdList.includes(stock['ticker'])) {
//   //                 stockCurrentPriceList.push(
//   //                     {
//   //                         tickerId: stock['ticker'],
//   //                         stepSize: 0
//   //                     }
//   //                 );
//   //                 tickerIdList.push(stock['ticker']);
//   //             }
//   //         });
//   //         ladderStepSize.forEach((stepData) => {
//   //             if (tickerIdList.includes(stepData['lad_stock_name'])) {
//   //                 stockCurrentPriceList.forEach((stock, index) => {
//   //                     if (stepData['lad_stock_name'] === stock['tickerId']) {
//   //                         stockCurrentPriceList[index]['stepSize'] = stepData['lad_step_size'];
//   //                     }
//   //                 });
//   //             }
//   //         });
//   //     }
//   // }, 60000);
//   //<-------------------------------------------------Automated socket End------------------------------------------------------------->
// });

// const { optimizedHistoricalData } = require('./controllers/historicalDataController/optimizedHistoricalData')

// const { newHdCSV} = require('./controllers/historicalDataController/newHdCSV')

// const {historicalNewCsv} = require('./controllers/historicalDataController/historicalNewCsv')


const wsServer = new webSocket.Server({ port: 8080 });
// set port
server.listen(3000, "0.0.0.0", function () {
  console.log("Node app is running on port 3000");
});

module.exports = app;
