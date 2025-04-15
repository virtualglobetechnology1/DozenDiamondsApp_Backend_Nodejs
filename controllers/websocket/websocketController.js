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
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { dd_selected_stocks } = require("../../util/associations");
const { executeOrderForSimulation } = require("../order/orderMethods");
const {
  handleRealTimePaper,
} = require("../ladder/ladderPracticeMarketMethods");
let smart_api = new SmartAPI({
  api_key: "1eJAppsH",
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
const { dd_stock_price_range } = require("../../models/stock/stockPriceRangeModel");
const { checkToConvertGttOrderToLimitOrder } = require("./angelOneWebSocket/brokerWebSocketController");
const { tickerQueue } = require("../../checkQueue");

const openAngelOneWebSocket = async (jwtToken, feedToken) => {
  // 1. Get user's selected stocks
  const userSelectedStocks = await dd_stock.findAll({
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

  // 2. Prepare security code lists
  const bseSecurityCodeList = userSelectedStocks
    .filter((ticker) => ticker.ticker_exchange === "BSE")
    .map((ticker) => ticker.stock_security_code);

  const nseSecurityCodeList = userSelectedStocks
    .filter((ticker) => ticker.ticker_exchange === "NSE")
    .map((ticker) => ticker.stock_security_code);

  // 3. Initialize WebSocket and buffers
  const web_socket = new WebSocketV2({
    jwttoken: jwtToken,
    apikey: "1eJAppsH",
    clientcode: "P481181",
    feedtype: feedToken,
  });

  const priceUpdateBuffer = new Map();
  let isProcessing = false;
  let processingInterval;

  // 4. WebSocket connection handler
  web_socket
    .connect()
    .then(() => {
      // 4a. Subscribe to market data
      const bse_json_req = {
        correlationID: "bse_correlation_id",
        action: 1,
        mode: 3,
        exchangeType: 3,
        tokens: bseSecurityCodeList,
      };
      web_socket.fetchData(bse_json_req);

      const nse_json_req = {
        correlationID: "nse_correlation_id",
        action: 1,
        mode: 3,
        exchangeType: 1,
        tokens: nseSecurityCodeList,
      };
      web_socket.fetchData(nse_json_req);

      // 4b. Set up processing interval
      processingInterval = setInterval(async () => {
        if (isProcessing || priceUpdateBuffer.size === 0) return;

        isProcessing = true;
        const updates = Array.from(priceUpdateBuffer.values());
        priceUpdateBuffer.clear();

        try {
          // Process database updates
          for (const update of updates) {
            const [rowsUpdated] = await dd_stock.update(
              {
                angelonenewclosedprice: update.lastTradedPrice,
                timestamp: new Date(),
              },
              {
                where: { stock_security_code: update.tokenInt },
              }
            );
            if (rowsUpdated > 0) {
              // Async logging
              fs.appendFile(
                path.join(__dirname, "price_change_logs.log"),
                JSON.stringify(update.logEntry, null, 2) + ",\n",
                (err) => {
                  if (err) console.error("Log write failed:", err);
                }
              );
            }
          }
          const updatedCircuitLimitTickerIdList = [];
          for (const update of updates) {
            const stockDetails = await dd_stock.findOne(
              {
                attributes: ["ticker_id", "stock_security_code"],
                where: { stock_security_code: update.tokenInt },
                raw: true
              },
            );

            if (stockDetails) {
              const existingStockRange = await dd_stock_price_range.findOne({
                attributes: ["upperCircuitPrice", "lowerCircuitPrice", "ticker_id"],
                where: { ticker_id: stockDetails.ticker_id, deleted_stock: 0 },
                raw: true,
              });

              if (
                existingStockRange &&
                (convertToCurrency(existingStockRange.upperCircuitPrice) !== convertToCurrency(update.upperCircuit) ||
                convertToCurrency(existingStockRange.lowerCircuitPrice) !== convertToCurrency(update.lowerCircuit))
              ) {
                const [rowsUpdated] = await dd_stock_price_range.update({
                  price: update.lastTradedPrice,
                  upperCircuitPrice: update.upperCircuit,
                  lowerCircuitPrice: update.lowerCircuit,
                  updated_at: new Date(),
                }, { where: { ticker_id: existingStockRange.ticker_id, deleted_stock: 0 } });

                if (rowsUpdated > 0) {
                  updatedCircuitLimitTickerIdList.push(existingStockRange.ticker_id);
                }
              }
            }
            // await tickerQueue.add(updatedCircuitLimitTickerIdList, { delay: 1000 });
            if (updatedCircuitLimitTickerIdList.length > 0) {
              await checkToConvertGttOrderToLimitOrder(updatedCircuitLimitTickerIdList);
            }
          }


          // Post-processing
          await Promise.all([
            ddStockWebSocket(ddStockTableWs) &&
              handleRealTimePaper(Array.from(updates.map((u) => u.tokenInt))),
          ]);
        } catch (error) {
          console.error("Batch processing error:", error);
        } finally {
          isProcessing = false;
        }
      }, 10000); // 10-second interval

      // 4c. Handle incoming ticks
      web_socket.on("tick", (data) => {
        if (data === "pong") return;

        try {
          const tokenInt = parseInt(data.token.replace(/"/g, ""), 10);
          const lastTradedPrice =
            convertToCurrency(data.last_traded_price) / 100;
          const upperCircuit =
            convertToCurrency(data.upper_circuit) / 100;
          const lowerCircuit =
            convertToCurrency(data.lower_circuit) / 100;

          // Update buffer with latest price
          priceUpdateBuffer.set(tokenInt, {
            tickerId: data.token,
            tokenInt,
            lastTradedPrice,
            upperCircuit,
            lowerCircuit,
            logEntry: {
              timestamp: new Date().toISOString(),
              subscription_mode: data.subscription_mode,
              exchange_type: data.exchange_type,
              token: tokenInt,
              sequence_number: data.sequence_number,
              exchange_timestamp: data.exchange_timestamp,
              last_traded_price: lastTradedPrice,
            },
          });

          // Safety check for buffer size
          if (priceUpdateBuffer.size > 1000) {
            console.warn(
              "Buffer size exceeded 1000 entries - processing early"
            );
            processingInterval.refresh(); // Trigger immediate processing
          }
        } catch (error) {
          console.error("Tick processing error:", error);
        }
      });

      // 4d. Handle WebSocket closure
      web_socket.on("close", () => {
        clearInterval(processingInterval);
        priceUpdateBuffer.clear();
        console.log("WebSocket connection closed");
      });
    })
    .catch((err) => {
      console.error("WebSocket connection failed:", err);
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

    const tokenTickerIdList = userSelectedStocks.map(
      (tickerId) => tickerId.ss_ticker_id
    );

    console.log("jwtToken", jwtToken);
    let web_socket = new WebSocketV2({
      jwttoken: `${jwtToken}`,
      apikey: "1eJAppsH",
      clientcode: "P481181",
      feedtype: `${feedToken}`,
    });

    web_socket.connect().then((res) => {
      let json_req = {
        correlationID: "correlation_id",
        action: 1,
        mode: 1,
        exchangeType: 1,
        tokens: tokenTickerIdList,
      };

      web_socket.close(json_req);

      async function receiveTick(data) {
        console.log("receiveTick:::::", data);
      }
    });
  } catch (error) {
    throw new error
  }
};

const handleWebsocketStartStop = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingStatus = req.body.websocket;
    // const token = TOTP.generate("MT2NLR3RCXXUHSLTIQGCO7BM34");
    // let sessionData = await smart_api
    //   .generateSession("AAAA921645", "0786", `${token.otp}`)
    //   .catch((err) => {
    //     console.error("Session generation error:", err);
    //     return null;
    //   });
    const token = TOTP.generate("GR5YYZHP2HBEVJ3Q2S4NMNYU2Y");
    const sessionData = await smart_api
      .generateSession("P481181", "2023", `${token.otp}`)
      .catch((err) => {
        console.error("Session generation error:", err);
        return null;
      });

    if (sessionData) {
      const { jwtToken, feedToken } = sessionData.data;

      if (tradingStatus) {
        await openAngelOneWebSocket(jwtToken, feedToken);

        return successResponse(res, 200, "Websocket start");
      } else {
        await closeAngelOneWebSocket(userId, jwtToken, feedToken);
        return successResponse(res, 200, "Websocket start");
      }
    }
  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while handleWebSocket start-stop."
      ),
      req.url
    );
  }
};
const handleWebsocket = async (userId, tradingStatus) => {
  try {
    console.log("userId", userId, tradingStatus);

    const token = TOTP.generate("MT2NLR3RCXXUHSLTIQGCO7BM34");
    let sessionData = await smart_api
      .generateSession("AAAA921645", "0786", `${token.otp}`)
      .catch((err) => {
        console.error("Session generation error:", err);
        return null;
      });
    console.log("sessionData", sessionData);
    while (!sessionData.data) {
      sessionData = await smart_api
        .generateSession("AAAA921645", "0786", `${token.otp}`)
        .catch((err) => {
          console.error("Session generation error:", err);
          return null;
        });
    }
    if (sessionData.data) {
      const { jwtToken, feedToken } = sessionData.data;

      if (tradingStatus) {
        await openAngelOneWebSocket(jwtToken, feedToken);
      } else {
        await closeAngelOneWebSocket(userId, jwtToken, feedToken);
      }
    }
  } catch (error) {
    console.log("error", error);
    throw error;
  }
};

const handleAngelSocket = async () => {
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
      openAngelOneWebSocketInsertHistory(jwtToken, feedToken);
    }
  } catch (error) {
    console.log("error", error);
    throw error;
  }
};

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

  subscribeToWebSocket(
    webSocket,
    bseSecurityCodeList,
    nseSecurityCodeList,
    ncdexSecurityCodeList,
    mcxSecurityCodeList
  );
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

const subscribeToWebSocket = (
  webSocket,
  bseSecurityCodeList,
  nseSecurityCodeList,
  ncdexSecurityCodeList,
  mcxSecurityCodeList
) => {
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

const processAggregatedData = async (
  aggregatedData,
  stocks,
  lastProcessedTimestamps
) => {
  const now = Date.now();
  const recordsToInsert = [];

  Object.keys(aggregatedData).forEach((token) => {
    const stock = stocks.find((ticker) => ticker.ticker_security_code == token);

    if (
      stock &&
      (!lastProcessedTimestamps[token] ||
        now - lastProcessedTimestamps[token] >= 60000)
    ) {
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

      delete aggregatedData[token];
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
  handleAngelSocket,
};
