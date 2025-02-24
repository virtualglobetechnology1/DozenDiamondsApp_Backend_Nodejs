const { WebSocket } = require("ws");
const {
  ddStockWebSocket,
  genericWebSocket,
} = require("./internalWebSocketController");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const NSELive = require("./nseData");

const userActivityWs = new WebSocket.Server({ noServer: true });

const genericWs = new WebSocket.Server({ noServer: true });

const ddStockTableWs = new WebSocket.Server({ noServer: true });
const userddstocks = new Map();
ddStockTableWs.on("connection", async (socket, req) => {
  const params = new URLSearchParams(req.url.split("?")[1]);
  const userId = params.get("userId");

  socket.userId = userId;
  const tickerIds = await dd_user_stock.findAll({
    where: { user_id: userId, isDeleteUserStock: false },
  });
  const tickerIdList = tickerIds.map((ticker) => ticker.us_ticker_id);

  const stockDataWithPrices = await dd_stock.findAll({
    attributes: [
      "ticker_id",
      "ticker_price",
      "ticker_name",
      "created_at",
      "updated_at",
      "dd_stock_id",
      "ticker_exchange",
    ],
    where: { ticker_id: tickerIdList },
  });
  console.log("her is the stock values", stockDataWithPrices);

  const messageData = await Promise.all(
    stockDataWithPrices.map(async (stock) => {
      const nse = new NSELive();
      const quote = await nse.stockQuote(stock.dataValues.ticker_name);

      const previousClose = quote?.priceInfo?.previousClose
        ? String(quote.priceInfo.previousClose)
        : null;

      return {
        created_at: stock.dataValues.created_at.toISOString(),
        updated_at: stock.dataValues.updated_at.toISOString(),
        dd_stock_id: stock.dataValues.dd_stock_id,
        ticker_id: stock.dataValues.ticker_id,
        ticker_name: stock.dataValues.ticker_name,
        ticker_price: String(stock.dataValues.ticker_price),
        ticker_exchange: stock.dataValues.ticker_exchange,
        previous_close: previousClose,
      };
    })
  );

  const initialMessage = JSON.stringify({
    ddStock: messageData,
  });

  socket.send(initialMessage);

  await ddStockWebSocket(ddStockTableWs);

  socket.on("close", () => {
    console.log(`Client with userId ${userId} disconnected.`);
  });

  socket.on("error", (error) => {
    console.error(`WebSocket error for userId ${userId}: ${error}`);
  });
});

userActivityWs.on("connection", (socket, req) => {
  socket.on("message", (message) => {
    console.log(`Received: ${message}`);
  });
  socket.on("close", () => {
    console.log("Client disconnected from /generic WebSocket.");
  });
});

genericWs.on("connection", async (socket, req) => {
  const params = new URLSearchParams(req.url.split("?")[1]);
  const userId = params.get("userId");
  let deviceId = params.get("deviceId");
  if (!deviceId) {
    deviceId = -1;
  }
  socket.userId = userId;
  socket.deviceId = deviceId;
  console.log("New client connected to /generic WebSocket.");
  await genericWebSocket(userId, genericWs);
  socket.on("message", (message) => {
    console.log(`Received: ${message}`);
  });
  socket.on("close", () => {
    console.log("Client disconnected from /generic WebSocket.");
  });
});

module.exports = { genericWs, userActivityWs, ddStockTableWs };
