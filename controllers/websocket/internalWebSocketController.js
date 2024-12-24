const { WebSocket } = require("ws");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");

const ddStockWebSocket = async (userId, ddStockTableWs) => {
  try {
    const ddUserStock = await dd_user_stock.findAll({
      where: { user_id: userId },
    });

    const tickerIds = ddUserStock.map((stock) => stock.us_ticker_id);

    const ddStock = await dd_stock.findAll({
      where: { ticker_id: tickerIds },
    });

    const initialMessage = JSON.stringify({
      ddStock,
    });

    ddStockTableWs.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(initialMessage);
      }
    });
  } catch (err) {
    console.error(`error in the ddStockWebSocket ${err}`);
  }
};
module.exports = { ddStockWebSocket };
