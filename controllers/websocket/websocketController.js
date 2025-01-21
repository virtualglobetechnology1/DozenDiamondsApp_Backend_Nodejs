const { TOTP } = require("totp-generator");
const {
  SmartAPI,
  WebSocket,
  WebSocketClient,
  WebSocketV2,
} = require("smartapi-javascript");
const fs = require("fs");
const path = require("path");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler");
const { dd_selected_stocks } = require("../../util/associations");
const { executeOrderForSimulation } = require("../order/orderMethods");
const base32 = require('base32.js'); 
const {
  handleSimulationPaper,
} = require("../ladder/ladderPracticeMarketMethods");
let smart_api = new SmartAPI({
  api_key: "1eJAppsH", // PROVIDE YOUR API KEY HERE
  // OPTIONAL : If user has valid access token and refresh token then it can be directly passed to the constructor.
  // access_token: "YOUR_ACCESS_TOKEN",
  // refresh_token: "YOUR_REFRESH_TOKEN"
});
const webSocket = require("ws");
const { dd_stock } = require("../../models/stock/stockModel");
const { Op, Sequelize } = require("sequelize");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const { ddStockTableWs } = require("../websocket/webSocketInitializer");
const { ddStockWebSocket } = require("./internalWebSocketController");
const StockPriceHistory = require("../../models/StockPriceHistory/StockPriceHistory.model");
const { log } = require("console");
const StockPriceInsertLog = require("../../models/StockPriceHistory/StockPriceInsertLog.model");

const openAngelOneWebSocket = async (userId, jwtToken, feedToken, socket) => {
  const userSelectedStocks = await dd_stock.findAll({
    // attributes: [
    //   "ticker_name",
    //   "ticker_id",
    //   "stock_security_code",
    //   "stock_isin_no",
    //   "ticker_exchange",
    //   "ticker_price",
    // ],
    attributes: [
      "ticker_name",
      "ticker_id",
      "stock_security_code",
      "stock_isin_no",
      "ticker_exchange",
      "ticker_price",
    ],
    where: {
      [Op.or]: [
        { number_of_ladder: { [Op.gt]: 0 } },
        { number_of_watchlist: { [Op.gt]: 0 } },
      ],
    },
    group: ["stock_security_code"],
    raw: true,
  });

  console.log("userSelectedStocks", userSelectedStocks.length);
  //filter nse and bse stocks
  const bseSecurityCodeList = userSelectedStocks
    .filter((ticker) => ticker.ticker_exchange === "BSE")
    .map((ticker) => ticker.stock_security_code);
  const nseSecurityCodeList = userSelectedStocks
    .filter((ticker) => ticker.ticker_exchange == "NSE")
    .map((tickerId) => tickerId.stock_security_code);
  console.log(
    "bseSecurityCodeList",
    bseSecurityCodeList,
    bseSecurityCodeList.length
  );
  console.log(
    "nseSecurityCodeList",
    nseSecurityCodeList,
    nseSecurityCodeList.length
  );
  // const tokenTickerIdList = userSelectedStocks.map((tickerId) => tickerId.ss_security_code)
  // console.log("tokenTickerIdList", tokenTickerIdList.length)
  // let jwtToken = process.env.JWT_TOKEN;
  // let jwtToken = fs.readFileSync("smart-api-token.txt", "utf-8");
  // console.log("jwtToken", jwtToken)

  // let web_socket = new WebSocketV2({
  //   jwttoken: `${jwtToken}`,
  //   apikey: "1eJAppsH",
  //   clientcode: "P481181",
  //   feedtype: `${feedToken}`,
  // });
  let web_socket = new WebSocketV2({
    jwttoken: `${jwtToken}`,
    apikey: "ud748TlJ",
    clientcode: "AAAA921645",
    feedtype: `${feedToken}`,
  });




  // for mode, action and exchangeTypes , can use values from constants file.
  // web_socket.close();
  web_socket
    .connect()
    .then((res) => {
      let bse_json_req = {
        correlationID: "bse_correlation_id",
        action: 1,
        mode: 1,
        exchangeType: 3,
        tokens: bseSecurityCodeList,
      };
      web_socket.fetchData(bse_json_req);
      let nse_json_req = {
        correlationID: "nse_correlation_id",
        action: 1,
        mode: 1,
        exchangeType: 1,
        tokens: nseSecurityCodeList,
      };
      web_socket.fetchData(nse_json_req);
      web_socket.on("tick", receiveTick); //

      async function receiveTick(data) {
        // console.log("receiveTick:::::", data);
        // if (socket.readyState === webSocket.OPEN) {
        //   let tickerId;
        //   if (data != "pong") {
        //     // const token = data?.token?.replace(/['"]+/g, "");
        //     const token = data?.token?.replace(/^["']|["']$/g, "");

        //     tickerId = await dd_ticker_list.findOne({
        //       attributes: ["ticker_id"],
        //       where: { ticker_security_code: token },
        //     });

        //     console.log("tickerId", tickerId);

        //     if (tickerId) {
        //       data.ticker_id = tickerId.ticker_id;
        //     }
        //     socket.send(JSON.stringify(data));
        //   }
        // }
        if (data != "pong") {
          console.log("data", data);
          const tokenInt = parseInt(data.token.replace(/"/g, ""), 10);
          console.log("token-id", tokenInt);
          //update broker ltp in db
          const lastTradedPrice =
            convertToCurrency(data.last_traded_price) / 100;
          const stock = await dd_selected_stocks.findOne({
            where: { ss_security_code: tokenInt, ss_removed: 0 },
            attributes: [
              "ss_ltp_provided_by_broker",
              "ss_security_code",
              "ss_ticker_id",
            ],
            raw: true,
          });

          const ltpStock = await dd_stock.findOne({
            where: { stock_security_code: tokenInt },
            attributes: ["ticker_price", "ticker_id"],
            raw: true,
          });
          console.log("stock-->", ltpStock?.ticker_id);
          console.log(
            "isPriceChange",
            ltpStock?.ticker_price,
            lastTradedPrice,
            convertToCurrency(ltpStock.ticker_price) != lastTradedPrice
          );
          if (
           
            convertToCurrency(ltpStock.ticker_price) != lastTradedPrice
          ) {
            // const isPriceUpdatedInDb = await dd_selected_stocks.update(
            //   { ss_ltp_provided_by_broker: lastTradedPrice },
            //   { where: { ss_security_code: tokenInt, ss_removed: 0 } }
            // );

            const isRealPriceUpdatedInDb = await dd_stock.update(
              {
                angelonenewclosedprice: lastTradedPrice,
                Timestamp: new Date(),
              },
              {where:{ticker_id: ltpStock?.ticker_id}}
            );
            console.log(
              "isPriceUpdatedInDb:",

              isRealPriceUpdatedInDb
            );
            console.log("Price updated to:", lastTradedPrice);

            // Prepare log entry
            const logEntry = {
              timestamp: new Date().toISOString(),
              subscription_mode: data.subscription_mode,
              exchange_type: data.exchange_type,
              token: tokenInt,
              sequence_number: data.sequence_number,
              exchange_timestamp: data.exchange_timestamp,
              last_traded_price: lastTradedPrice,
            };

            // Write log to file
            const logFilePath = path.join(__dirname, "price_change_logs.log");
            fs.appendFileSync(
              logFilePath,
              JSON.stringify(logEntry, null, 2) + ",\n",
              "utf8"
            );
            console.log("Logged price change:", logEntry);

            await ddStockWebSocket(ddStockTableWs);
            if (userId) {
              await handleSimulationPaper(
                userId,
                "REALTIME-PAPER",
                tokenInt,
                res
              );
            }
          } else {
            console.log("No price change detected.");
          }
        }
      }
    })
    .catch((err) => {
      console.error("here is the error", err);
    });
};

const closeAngelOneWebSocket = async (userId, jwtToken, feedToken) => {
  try {
    const userSelectedStocks = await dd_selected_stocks.findAll({
      attributes: [
        "ss_ticker",
        "ss_ticker_id",
        "ss_isin_no",
        "ss_exchange",
        "ss_ltp_provided_by_broker",
      ],
      where: { ss_reg_id: userId, ss_removed: 0 },
      raw: true,
    });
    // console.log("userSelectedStocks", userSelectedStocks)

    const tokenTickerIdList = userSelectedStocks.map(
      (tickerId) => tickerId.ss_ticker_id
    );
    // console.log("tokenTickerIdList", tokenTickerIdList)
    // let jwtToken = process.env.JWT_TOKEN;
    // let jwtToken = fs.readFileSync("smart-api-token.txt", "utf-8");
    console.log("jwtToken", jwtToken);
    let web_socket = new WebSocketV2({
      jwttoken: `${jwtToken}`,
      apikey: "1eJAppsH",
      clientcode: "P481181",
      feedtype: `${feedToken}`,
    });
    // for mode, action and exchangeTypes , can use values from constants file.
    web_socket.connect().then((res) => {
      let json_req = {
        correlationID: "correlation_id",
        action: 1,
        mode: 1,
        exchangeType: 1,
        tokens: tokenTickerIdList,
      };

      web_socket.close(json_req);
      // web_socket.close('tick', receiveTick);

      async function receiveTick(data) {
        console.log("receiveTick:::::", data);
      }
    });
  } catch (error) {
    return errorResponse(res, 500, "Server Error", error);
  }
};

const handleWebsocketStartStop = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingStatus = req.body.websocket;
    const token = TOTP.generate("GR5YYZHP2HBEVJ3Q2S4NMNYU2Y");
    // const token = TOTP.generate("MVSGKNBTMI3GGLLDHEYDMLJUGRSTELLBHAYTELLGGRRDEMJWHBSTSMBXMY");
    const sessionData = await smart_api
      .generateSession("P481181", "2023", `${token.otp}`)
      .catch((err) => {
        console.error("Session generation error:", err);
        return null;
      });
    // console.log("sessionData", sessionData)
    if (sessionData) {
      const { jwtToken, feedToken } = sessionData.data;

      if (tradingStatus) {
        await openAngelOneWebSocket(userId, jwtToken, feedToken);

        return successResponse(res, 200, "Websocket start");
      } else {
        await closeAngelOneWebSocket(userId, jwtToken, feedToken);
        return successResponse(res, 200, "Websocket start");
      }
    }
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500, "Server Error", error);
  }
};
const handleWebsocket = async (userId, tradingStatus, socket) => {
  try {
    
    const token = TOTP.generate("MT2NLR3RCXXUHSLTIQGCO7BM34");
     
    console.log("token", token);
    
    const sessionData = await smart_api
      // .generateSession("P481181", "2023", `${token.otp}`)
      .generateSession("AAAA921645", "0786", `${token.otp}`)
      .catch((err) => {
        console.error("Session generation error:", err);
        return null;
      });
    console.log("sessionData", sessionData);
    if (sessionData) {
      const { jwtToken, feedToken } = sessionData.data;

      if (tradingStatus) {
        await openAngelOneWebSocket(userId, jwtToken, feedToken, socket);

        // return successResponse(res, 200, "Websocket start")
      } else {
        await closeAngelOneWebSocket(userId, jwtToken, feedToken);
        // return successResponse(res, 200, "Websocket start")
      }
    }
  } catch (error) {
    console.log("error", error);
    throw error;
  }
};

const handleAngelSocket =async () =>{
    try {
      const token = TOTP.generate("MT2NLR3RCXXUHSLTIQGCO7BM34");

      const sessionData = await smart_api
      .generateSession("AAAA921645", "0786", `${token.otp}`)
      .catch((err) => {
        console.error("Session generation error:", err);
        return null;
      });
    console.log("sessionData", sessionData);
    if (sessionData) {
      const { jwtToken, feedToken } = sessionData.data;
     
      console.log("token", token);
      openAngelOneWebSocketInsertHistory(jwtToken, feedToken)

    }
      
    } catch (error) {
      console.log("error", error);
    throw error;
    }
}

// const openAngelOneWebSocketInsertHistory = async (jwtToken, feedToken) => {
//   try {
//     const userSelectedStocks = await dd_ticker_list.findAll({
//       attributes: [
//         "ticker_issuer_name",
//         "ticker_id",
//         "ticker_security_code",
//         "ticker_isin_no",
//         "ticker_exchange"
//       ],
//       raw: true,
//       where: {
//         ticker_security_code: {
//           [Sequelize.Op.ne]: null,
//         },
//       },
//       order: [["ticker_id", "DESC"]],
//     });
 
//     const chunkSize = 1000;
//     const totalStocks = userSelectedStocks.length;

//     const processStockChunks = async (stocks) => {
//       const bseSecurityCodeList = stocks
//         .filter((ticker) => ticker.ticker_exchange === "BSE")
//         .map((ticker) => ticker.ticker_security_code);

//       const nseSecurityCodeList = stocks
//         .filter((ticker) => ticker.ticker_exchange === "NSE")
//         .map((ticker) => ticker.ticker_security_code);

//       console.log("BSE Security Code List:", bseSecurityCodeList.length);
//       console.log("NSE Security Code List:", nseSecurityCodeList.length);

//       const web_socket = new WebSocketV2({
//         jwttoken: `${jwtToken}`,
//         apikey: "ud748TlJ",
//         clientcode: "AAAA921645",
//         feedtype: `${feedToken}`,
//       });
     

//       const aggregatedData = {}; 
//       const lastProcessedTimestamps = {}; 

//       web_socket.connect().then(() => {
//         web_socket.fetchData({
//           correlationID: "bse_correlation_id",
//           action: 1,
//           mode: 1,
//           exchangeType: 3,
//           tokens: bseSecurityCodeList,
//         });

//         web_socket.fetchData({
//           correlationID: "nse_correlation_id",
//           action: 1,
//           mode: 1,
//           exchangeType: 1,
//           tokens: nseSecurityCodeList,
//         });
        
//         web_socket.on("tick", (data) => {
//           console.log("data", data);
//           if (data !== "pong") {
//             const tokenInt = parseInt(data.token.replace(/"/g, ""), 10);
//             const lastTradedPrice = convertToCurrency(data.last_traded_price) / 100;

//             aggregatedData[tokenInt] = {
//               tokenInt,
//               lastTradedPrice,
//               subscription_mode: data.subscription_mode,
//               exchange_type: data.exchange_type,
//               sequence_number: data.sequence_number,
//               exchange_timestamp: data.exchange_timestamp,
//               received_at: new Date(),
//             };
//           }
//         });

//         // Process aggregated data every minute
//         setInterval(async () => {
//           const now = Date.now();
//           const recordsToInsert = [];
         
//           Object.keys(aggregatedData).forEach((token) => {
//             const stock = stocks.find((ticker) => ticker.ticker_security_code == token);

//             if (stock && (!lastProcessedTimestamps[token] || now - lastProcessedTimestamps[token] >= 60000)) {
//               const data = aggregatedData[token];
//               lastProcessedTimestamps[token] = now;

//               recordsToInsert.push({
//                 ticker_name: stock.ticker_issuer_name,
//                 timestamp: new Date(),
//                 ticker_exchange: stock.ticker_exchange,
//                 stock_security_code: token,
//                 stock_isin_no: stock.ticker_isin_no,
//                 stock_price: data.lastTradedPrice,
//                 created_at: new Date(),
//                 updated_at: new Date(),
//               });

//               delete aggregatedData[token]; // Clear processed stock data
//             }
//           });

//           if (recordsToInsert.length > 0) {
//             await StockPriceHistory.bulkCreate(recordsToInsert);
//             console.log(`Inserted ${recordsToInsert.length} records into history.`);
//             await StockPriceInsertLog.create({
//               records_inserted: recordsToInsert.length,
//               timestamp: new Date(),
//             });
//             console.log(`Logged ${recordsToInsert.length} records to insert log.`);
//           }
//         }, 60000); 
//       }).catch((error) => {
//         console.error("WebSocket connection error:", error);
//       });
//     };

//     // Loop through the stocks in chunks of 1000
//     for (let i = 0; i < totalStocks; i += chunkSize) {
//       const chunk = userSelectedStocks.slice(i, i + chunkSize);
//       await processStockChunks(chunk);
//     }

//   } catch (error) {
//     console.error("Error in openAngelOneWebSocketInsertHistory:", error);
//   }
// };


const openAngelOneWebSocketInsertHistory = async (jwtToken, feedToken) => {
  try {
    const userSelectedStocks = await fetchUserSelectedStocks();
    const chunkSize = 1000;
    const totalStocks = userSelectedStocks.length;

    for (let i = 0; i < totalStocks; i += chunkSize) {
      const chunk = userSelectedStocks.slice(i, i + chunkSize);
      await processStockChunks(chunk, jwtToken, feedToken);
    }
  } catch (error) { 
    console.error("Error in openAngelOneWebSocketInsertHistory:", error);
  }
};

const fetchUserSelectedStocks = async () => {
  return await dd_ticker_list.findAll({
    attributes: [
      "ticker_issuer_name",
      "ticker_id",
      "ticker_security_code",
      "ticker_isin_no",
      "ticker_exchange",
    ],
    raw: true,
    where: {
      ticker_security_code: {
        [Sequelize.Op.ne]: null,
      },
    },
    order: [["ticker_id", "DESC"]],
  });
};


const processStockChunks = async (stocks, jwtToken, feedToken) => {
  const bseSecurityCodeList = getSecurityCodeList(stocks, "BSE");
  const nseSecurityCodeList = getSecurityCodeList(stocks, "NSE");
  const ncdexSecurityCodeList = getSecurityCodeList(stocks, "NCDEX");
  const mcxSecurityCodeList = getSecurityCodeList(stocks, "MCX");

  console.log("BSE Security Code List:", bseSecurityCodeList.length);
  console.log("NSE Security Code List:", nseSecurityCodeList.length);
  console.log("NCDEX Security Code List:", ncdexSecurityCodeList.length);
  console.log("MCX Security Code List:", mcxSecurityCodeList.length);
  

  const webSocket = createWebSocketConnection(jwtToken, feedToken);
  const aggregatedData = {};
  const lastProcessedTimestamps = {};

  await webSocket.connect();

  subscribeToWebSocket(webSocket, bseSecurityCodeList, nseSecurityCodeList,ncdexSecurityCodeList,mcxSecurityCodeList);
  handleWebSocketTicks(webSocket, aggregatedData);

  setInterval(() => {
    processAggregatedData(aggregatedData, stocks, lastProcessedTimestamps);
  }, 60000);
};
const getSecurityCodeList = (stocks, exchange) => {
  return stocks
    .filter((ticker) => ticker.ticker_exchange === exchange)
    .map((ticker) => ticker.ticker_security_code);
};

const createWebSocketConnection = (jwtToken, feedToken) => {
  return new WebSocketV2({
    jwttoken: jwtToken,
    apikey: "ud748TlJ",
    clientcode: "AAAA921645",
    feedtype: feedToken,
  });
};

const subscribeToWebSocket = (webSocket, bseSecurityCodeList, nseSecurityCodeList, ncdexSecurityCodeList,mcxSecurityCodeList) => {
  webSocket.fetchData({
    correlationID: "bse_correlation_id",
    action: 1,
    mode: 1,
    exchangeType: 3,
    tokens: bseSecurityCodeList,
  });

  webSocket.fetchData({
    correlationID: "nse_correlation_id",
    action: 1,
    mode: 1,
    exchangeType: 1,
    tokens: nseSecurityCodeList,
  });

  webSocket.fetchData({
    correlationID: "ncdex_correlation_id",
    action: 1,
    mode: 1,
    exchangeType: 4,
    tokens: ncdexSecurityCodeList,
  });

  webSocket.fetchData({
    correlationID: "mcx_correlation_id",
    action: 1,
    mode: 1,
    exchangeType: 5,
    tokens: mcxSecurityCodeList,
  });
};

const handleWebSocketTicks = (webSocket, aggregatedData) => {
  webSocket.on("tick", (data) => {
    if (data !== "pong") {
      const tokenInt = parseInt(data.token.replace(/"/g, ""), 10);
      const lastTradedPrice = convertToCurrency(data.last_traded_price) / 100;

      aggregatedData[tokenInt] = {
        tokenInt,
        lastTradedPrice,
        subscription_mode: data.subscription_mode,
        exchange_type: data.exchange_type,
        sequence_number: data.sequence_number,
        exchange_timestamp: data.exchange_timestamp,
        received_at: new Date(),
      };
    }
  });
};

const processAggregatedData = async (aggregatedData, stocks, lastProcessedTimestamps) => {
  const now = Date.now();
  const recordsToInsert = [];

  Object.keys(aggregatedData).forEach((token) => {
    const stock = stocks.find((ticker) => ticker.ticker_security_code == token);

    if (stock && (!lastProcessedTimestamps[token] || now - lastProcessedTimestamps[token] >= 60000)) {
      const data = aggregatedData[token];
      lastProcessedTimestamps[token] = now;

      recordsToInsert.push({
        ticker_name: stock.ticker_issuer_name,
        timestamp: new Date(),
        ticker_exchange: stock.ticker_exchange,
        stock_security_code: token,
        stock_isin_no: stock.ticker_isin_no,
        stock_price: data.lastTradedPrice,
        created_at: new Date(),
        updated_at: new Date(),
      });

      delete aggregatedData[token]; // Clear processed stock data
    }
  });

  if (recordsToInsert.length > 0) {
    await insertStockPriceHistory(recordsToInsert);
  }
};

const insertStockPriceHistory = async (recordsToInsert) => {
  await StockPriceHistory.bulkCreate(recordsToInsert);
  console.log(`Inserted ${recordsToInsert.length} records into history.`);

  await StockPriceInsertLog.create({
    records_inserted: recordsToInsert.length,
    timestamp: new Date(),
  });

  console.log(`Logged ${recordsToInsert.length} records to insert log.`);
};



module.exports = {
  openAngelOneWebSocket,
  handleWebsocketStartStop,
  handleWebsocket,
  handleAngelSocket
};
