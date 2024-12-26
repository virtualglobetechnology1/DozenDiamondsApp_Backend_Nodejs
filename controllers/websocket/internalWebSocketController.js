const { WebSocket } = require("ws");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_registrations } = require("../../util/associations");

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

const genericWebSocket = async (userId, genericWs) => {
  try {
    const accountStatus = await dd_registrations.findAll({
      where: { reg_id: userId, reg_account_status: "BLOCKED" },
    });
    console.log("here is the accountStatus", accountStatus);
    let initialMessage;
    if (accountStatus && accountStatus.length > 0) {
      initialMessage = JSON.stringify({
        isBlocked: true,
      });
      genericWs.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(initialMessage);
        }
      });
    }
  } catch (err) {
    console.error(`error in the genericWebSocket ${err}`);
  }
};
module.exports = { ddStockWebSocket, genericWebSocket };
