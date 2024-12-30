const { WebSocket } = require("ws");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_registrations } = require("../../util/associations");

const ddStockWebSocket = async (userId, ddStockTableWs) => {
  try {
    // compare ticker prize and angelonenewclosprice
    // store change price (ticker id)  in array
    // update ticker price as angelonenewclosprice by above ticker_id
    // find user id that has above ticker_id in dd_user_stock
    // send this users prize 


    // const ddUserStock = await dd_user_stock.findAll({
    //   where: { user_id: userId },
    // });

    // const tickerIds = ddUserStock.map((stock) => stock.us_ticker_id);


    // Ticker prize
    const ddStock = await dd_stock.findAll({ });

    const unequalRows = ddStock.filter(
      (stock) => stock.ticker_price !== stock.angelonenewclosprice
    );

    const unequalTickerIds = unequalRows.map((row) => row.ticker_id);

    await Promise.all(
      unequalRows.map((row) =>
        dd_stock.update(
          { ticker_price: row.angelonenewclosprice },
          { where: { ticker_id: row.ticker_id } }
        )
      )
    );

    const affectedUsers = await dd_user_stock.findAll({
      where: { us_ticker_id: unequalTickerIds },
    });

    const affectedUserIds = [...new Set(affectedUsers.map((user) => user.user_id))];


    // const ddStock = await dd_stock.findAll({
    //   where: { ticker_id: tickerIds },
    // });

    const initialMessage = JSON.stringify({
      ddStock,
      unequalRows,
    })
    ddStockTableWs.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN &&  client.userId === userId) {
        client.send(initialMessage);
      }
    });
  } catch (err) {
    console.error(`error in the ddStockWebSocket ${err}`);
  }
};

const genericWebSocket = async (userId, genericWs) => {
  try {
    if (!genericWs || !genericWs.clients) {
      console.error("WebSocket server is not initialized or invalid.");
      return;
    }

    const accountStatus = await dd_registrations.findAll({
      where: { reg_id: userId, reg_account_status: "BLOCKED" },
    });
    console.log("here is the accountStatus", accountStatus);

    const initialMessage = JSON.stringify({
      isBlocked: accountStatus && accountStatus.length > 0,
    });

    genericWs.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && client.userId === userId) {
        client.send(initialMessage);
      }
    });
  } catch (err) {
    console.error(`error in the genericWebSocket ${err}`);
  }
};
module.exports = { ddStockWebSocket, genericWebSocket };
