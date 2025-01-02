const { WebSocket } = require("ws");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_registrations } = require("../../util/associations");

const ddStockWebSocket = async (userId, ddStockTableWs) => {
  try {
    // Ticker prize
    const ddStock = await dd_stock.findAll({
      attributes: [
        "ticker_id",
        "ticker_price",
        "angelonenewclosedprice",
        "ticker_name",
        "created_at",
        "updated_at",
        "dd_stock_id",
        "ticker_exchange",
      ],
    });

    // const ddStock = await dd_stock.findAll();

    const unequalRows = ddStock?.filter((stock) => {
      return (stock.dataValues?.ticker_price !==
        stock.dataValues?.angelonenewclosedprice) ==
        "null"
        ? 0
        : stock.dataValues?.ticker_price !==
            stock.dataValues?.angelonenewclosedprice;
    });
    console.log("here is the unequalRows", unequalRows);

    const unequalTickerIds = unequalRows.map((row) => {
      console.log("here is the row ", row);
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
            ticker_price: row.dataValues?.angelonenewclosedprice,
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

    const ddStockResponse = ddStock.map((stock) => {
      return {
        created_at: stock.dataValues.created_at.toISOString(),
        updated_at: stock.dataValues.updated_at.toISOString(),
        dd_stock_id: stock.dataValues.dd_stock_id,
        ticker_id: stock.dataValues.ticker_id,
        ticker_name: stock.dataValues.ticker_name,
        ticker_price: stock.dataValues.ticker_price,
        ticker_exchange: stock.dataValues.ticker_exchange,
      };
    });

    const initialMessage = JSON.stringify({
      ddStock: ddStockResponse,
    });

    ddStockTableWs.clients.forEach((client) => {
      console.log("here is the userIds", client.userId, userId);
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

const ddUserActivityWebSocket = async (userActivityWs) => {
  try {
    userActivityWs.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ message: "New user activity added" }));
      }
    });
  } catch (err) {
    console.error(`Error in ddUserActivityWebSocket: ${err}`);
  }
};

module.exports = {
  ddStockWebSocket,
  genericWebSocket,
  ddUserActivityWebSocket,
};
