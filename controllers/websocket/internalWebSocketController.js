const { WebSocket } = require("ws");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_registrations } = require("../../util/associations");
const dd_user_analytics = require("../../models/user/userAnalyticsModel");

const ddStockWebSocket = async (ddStockTableWs) => {
  try {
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

    const unequalRows = ddStock?.filter((stock) => {
      return (stock.dataValues?.ticker_price !==
        stock.dataValues?.angelonenewclosedprice) ==
        "null"
        ? 0
        : stock.dataValues?.ticker_price !==
            stock.dataValues?.angelonenewclosedprice;
    });

    const unequalTickerIds = unequalRows.map((row) => {
      return row.dataValues?.ticker_id;
    });

    await Promise.all(
      unequalRows.map(async (row) => {
        if (row.dataValues?.angelonenewclosedprice !== null) {
          const updatedOrNot = await dd_stock.update(
            {
              ticker_price: row.dataValues.angelonenewclosedprice,
              Timestamp: new Date(),
            },
            { where: { ticker_id: row.dataValues?.ticker_id } }
          );

          if (updatedOrNot[0] > 0) {
            console.log(
              `Stock with ticker_id ${row.dataValues.ticker_id} updated successfully.`
            );
          } else {
            console.log(
              `No rows updated for ticker_id ${row.dataValues.ticker_id}.`
            );
          }
        } else {
          console.log(
            `Skipping update for ticker_id ${row.dataValues?.ticker_id} because angelonenewclosedprice is null.`
          );
        }
      })
    );

    const affectedUsers = await dd_user_stock.findAll({
      where: { us_ticker_id: unequalTickerIds },
    });

    const affectedUserIds = [
      ...new Set(affectedUsers.map((user) => user.dataValues?.user_id)),
    ];

    console.log("here we are above the function", affectedUserIds);
    const countOfUsersActive = await dd_user_analytics.findOne({
      order: [["created_at", "DESC"]],
      attributes: ["active_watchlist_count"],
    });
    console.log("here is the count", countOfUsersActive.active_watchlist_count);
    if (
      !countOfUsersActive ||
      countOfUsersActive.active_watchlist_count !== ddStockTableWs.clients.size
    ) {
      await dd_user_analytics.create({
        active_watchlist_count: ddStockTableWs.clients.size,
      });
      console.log("New record created for active watchlist count.");
    } else {
      console.log("No need to create a new record.");
    }
    console.log("Number of clients:", ddStockTableWs.clients.size);
    ddStockTableWs.clients.forEach(async (client) => {
      if (
        client.readyState === WebSocket.OPEN &&
        affectedUserIds.includes(Number(client.userId))
      ) {
        console.log("here is the stock of the ", client.userId);
        try {
          const tickerIds = await dd_user_stock.findAll({
            where: { user_id: client.userId },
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

          const messageData = stockDataWithPrices.map((stock) => ({
            created_at: stock.dataValues.created_at.toISOString(),
            updated_at: stock.dataValues.updated_at.toISOString(),
            dd_stock_id: stock.dataValues.dd_stock_id,
            ticker_id: stock.dataValues.ticker_id,
            ticker_name: stock.dataValues.ticker_name,
            ticker_price: stock.dataValues.ticker_price,
            ticker_exchange: stock.dataValues.ticker_exchange,
          }));

          const initialMessage = JSON.stringify({
            ddStock: messageData,
          });

          client.send(initialMessage);
        } catch (error) {
          console.error("Error processing client message:", error);
        }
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
