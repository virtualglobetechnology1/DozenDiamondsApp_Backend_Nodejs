const { WebSocket } = require("ws");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_registrations } = require("../../util/associations");
const NSELive = require("./nseData");
const { convertToCurrency } = require("../reuse/conversion");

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
      where: { us_ticker_id: unequalTickerIds, isDeleteUserStock: false },
    });

    const affectedUserIds = [
      ...new Set(affectedUsers.map((user) => user.dataValues?.user_id)),
    ];

    ddStockTableWs.clients.forEach(async (client) => {
      if (
        client.readyState === WebSocket.OPEN &&
        affectedUserIds.includes(Number(client.userId))
      ) {
        try {
          const tickerIds = await dd_user_stock.findAll({
            where: { user_id: client.userId, isDeleteUserStock: false },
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
              "previous_close",
            ],
            where: { ticker_id: tickerIdList },
          });

          const messageData = await Promise.all(
            stockDataWithPrices.map(async (stock) => {
              return {
                created_at: stock.dataValues.created_at.toISOString(),
                updated_at: stock.dataValues.updated_at.toISOString(),
                dd_stock_id: stock.dataValues.dd_stock_id,
                ticker_id: stock.dataValues.ticker_id,
                ticker_name: stock.dataValues.ticker_name,
                ticker_price: String(stock.dataValues.ticker_price),
                ticker_exchange: stock.dataValues.ticker_exchange,
                previous_close: convertToCurrency(
                  stock.dataValues.previous_close
                ),
              };
            })
          );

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

    const accountStatus = await dd_registrations.findOne({
      where: { reg_id: userId, reg_account_status: "BLOCKED" },
      raw: true,
    });

    const addedMessageList = accountStatus
      ? [
          "Your account is blocked",
          "Please send an email to contact@dozediamods.com",
          "to unblock your account",
        ]
      : [];
    const iconBase64 =
      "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";

    const showAnotherLoginButton = true;
    const initialMessage = JSON.stringify({
      isBlocked: accountStatus ? true : false,
      message: addedMessageList,
      icon_base_64: iconBase64,
      show_another_login_button: showAnotherLoginButton,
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

const sendGenericWSMessageToUser = (genericWs, user_id, data) => {
  const userId = String(user_id);

  if (!genericWs || !genericWs.clients) {
    console.error("WebSocket server is not initialized.");
    return;
  }

  const gradedLogicObj = {
    orderMessage: data.message,
    orderId: data.orderId,
    type: data.type
  }

  const message = typeof data === "string" ? data : JSON.stringify(gradedLogicObj);

  genericWs.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN && String(client.userId) === userId) {
      client.send(message);
    }
  });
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
    throw err;
  }
};

module.exports = {
  ddStockWebSocket,
  genericWebSocket,
  ddUserActivityWebSocket,
  sendGenericWSMessageToUser,
};
