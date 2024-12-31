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
    const ddStock = await dd_stock.findAll({
      attributes: ["ticker_id", "ticker_price", "angelonenewclosedprice"],
    });
    console.log("ddStock", ddStock.dataValues);

    const unequalRows = ddStock?.filter((stock) => {
      console.log(
        stock.dataValues?.ticker_price,
        stock.dataValues?.angelonenewclosedprice,
        "stock.dataValues?.ticker_price !== stock.dataValues?.angelonenewclosprice"
      );

      return (stock.dataValues?.ticker_price !==
        stock.dataValues?.angelonenewclosedprice) ==
        "null"
        ? 0
        : stock.dataValues?.ticker_price !==
            stock.dataValues?.angelonenewclosedprice;
    });
    console.log("Filtered unequalRows:", JSON.stringify(unequalRows, null, 2));
    const unequalTickerIds = unequalRows.map((row) => {
      console.log(row);
      return row.dataValues?.ticker_id;
    });

    await Promise.all(
      unequalRows.map((row) => {
        console.log(
          row.dataValues?.ticker_id,
          row.dataValues?.ticker_price,
          "123456789"
        );

        dd_stock.update(
          {
            angelonenewclosedprice: row.dataValues?.ticker_price,
            Timestamp: new Date(),
          },
          { where: { ticker_id: row.dataValues?.ticker_id } }
        );
      })
    );

    const affectedUsers = await dd_user_stock.findAll({
      where: { us_ticker_id: unequalTickerIds },
    });

    const affectedUserIds = [
      ...new Set(affectedUsers.map((user) => user.dataValues?.user_id)),
    ];

    // const ddStock = await dd_stock.findAll({
    //   where: { ticker_id: tickerIds },
    // });

    const initialMessage = JSON.stringify({
      ddStock,
      unequalRows,
    });

    console.log("here is the initialMessage ", initialMessage);
    ddStockTableWs.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && client.userId === userId) {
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
