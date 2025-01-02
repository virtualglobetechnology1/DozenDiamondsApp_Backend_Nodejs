const { WebSocket } = require("ws");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_registrations } = require("../../util/associations");
const { Op } = require("sequelize");
const userSockets = new Map(); 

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
      ]
    });

 
    
    const unequalRows = ddStock?.filter((stock) => {
      const tickerPrice = stock.dataValues?.ticker_price ?? 0;
      const angelonePrice = stock.dataValues?.angelonenewclosedprice ?? 0;
    
      return tickerPrice !== angelonePrice;
    }).map((stock) => ({
      ticker_id: stock.dataValues?.ticker_id,
      angelonenewclosedprice: stock.dataValues?.angelonenewclosedprice,
    }));
    
    console.log("Ticker IDs with unequal prices:", unequalRows);

    const tickerIds = unequalRows.map((row) => row.ticker_id);

    const getUserIds = await dd_user_stock.findAll({
      attributes: ["user_id"],
      where: { us_ticker_id:{ [Op.in]: tickerIds }},
    });
   


    // const updatedStockPrices = await Promise.all(
    //   // unequalRows.map((row) =>
    //   //   dd_stock.update(
    //   //     {
    //   //       ticker_price: row.angelonenewclosedprice,
    //   //       Timestamp: new Date(),
    //   //     },
    //   //     { where: { ticker_id: row.ticker_id } }
    //   //   )
    //   // )
    // );
    
    // console.log("Updated stock prices:", updatedStockPrices);
    

  
    const ddStockResponse = ddStock.map((stock) => {
      return {
        created_at: stock.dataValues?.created_at.toISOString(),
        updated_at: stock.dataValues?.updated_at.toISOString(),
        dd_stock_id: stock.dataValues?.dd_stock_id,
        ticker_id: stock.dataValues?.ticker_id,
        ticker_name: stock.dataValues?.ticker_name,
        ticker_price: stock.dataValues?.ticker_price,
        ticker_exchange: stock.dataValues?.ticker_exchange,
      };
    });
    const initialMessage = JSON.stringify({
      ddStock: ddStockResponse,
    });
     
    let clientUserIds = Array.from(ddStockTableWs.clients)
    .map((client) => client.userId);
     console.log("clientUserIds",clientUserIds);
     

    let clientusers = [].concat(clientUserIds); 
    console.log("User IDs:",  clientusers);
    
    

   const promises = getUserIds.forEach(async(user) => {
      const userId = user.dataValues?.user_id; // Extract the user_id from dataValues
      console.log(`Processing userId ${clientUserIds}`);
    
         console.log("userSockets",clientusers.includes(String(userId)));
         
         if (clientusers.includes(String(userId))) {
          const stockDetails = await dd_user_stock.findAll({
            attributes: ["us_ticker_id"],
            where: { user_id: userId },
          });
        
          // If stock details are found, process them
          if (stockDetails && stockDetails.length > 0) {
            // Extract all the ticker_ids for the user
            const tickerIds = stockDetails.map(stock => stock.dataValues.us_ticker_id);
        
            // Fetch the stocks for these ticker_ids
            let ddStocks = await dd_stock.findAll({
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
              where: {
                ticker_id: { [Op.in]: tickerIds }, // Using Op.in to fetch multiple tickers
              },
            });
        
            // Prepare the stock data for the response
            const ddStockResponse = ddStocks.map((stock) => ({
              created_at: stock.dataValues?.created_at.toISOString(),
              updated_at: stock.dataValues?.updated_at.toISOString(),
              dd_stock_id: stock.dataValues?.dd_stock_id,
              ticker_id: stock.dataValues?.ticker_id,
              ticker_name: stock.dataValues?.ticker_name,
              ticker_price: stock.dataValues?.ticker_price,
              ticker_exchange: stock.dataValues?.ticker_exchange,
            }));
        
            // Convert the stock data to the format you want to send
            const initialMessage = JSON.stringify({ ddStock: ddStockResponse });
        
            // Step 4: Send the stock data to the matched clients
            ddStockTableWs.clients.forEach((client) => {
              if (client.readyState === WebSocket.OPEN && client.userId === userId) {
                console.log(`Sending response to client with userId ${userId}`);
                client.send(initialMessage);
              }
            });
          } else {
            console.log(`No stock details found for userId ${userId}`);
          }
        }
        
        
    
         
      
    });
  } catch (err) {
    console.error(`error in the ddStockWebSocket ${err}`);
  }
};
// const ddStockWebSocket = async (ddStockTableWs) => {
//   try {
//     // Ticker prize

    
//     let userId;
//     const webSockets = Array.from(ddStockTableWs?.clients || []); // Convert Set to an array

//     // Log the WebSocket and userId
//     webSockets.forEach((webSocket) => {
//       if (webSocket.userId) {  
//         userId = webSocket.userId;
//       }
//     });
    
//     const totalTickeridswithusers = await dd_user_stock.findAll({
//       attributes: ["us_ticker_id"],
//       where: { user_id: userId },
//     });
   
//      if(!totalTickeridswithusers){
//       return res.status(400).json({ message: "No Stock Found" });
//      }
    
    
//     const ddStock = await dd_stock.findAll({
//       attributes: [
//         "ticker_id",
//         "ticker_price",
//         "angelonenewclosedprice",
//         "ticker_name",
//         "created_at",
//         "updated_at",
//         "dd_stock_id",
//         "ticker_exchange",
//       ],
//       where: {
//         ticker_id: totalTickeridswithusers.map((ticker) => ticker.dataValues?.us_ticker_id),
//       },
//     });

//     // const ddStock = await dd_stock.findAll();
    
//     const unequalRows = ddStock?.filter((stock) => {
//       return (stock.dataValues?.ticker_price !==
//         stock.dataValues?.angelonenewclosedprice) ==
//         "null"
//         ? 0
//         : stock.dataValues?.ticker_price !==
//             stock.dataValues?.angelonenewclosedprice;
//     });
//     console.log("here is the unequalRows", unequalRows);

//     // const unequalTickerIds = unequalRows.map((row) => {
//     //   console.log("here is the row ", row);
//     //   return row.dataValues?.ticker_id;
//     // });

//     await Promise.all(
//       unequalRows.map((row) => {
//         console.log(
//           row.dataValues?.ticker_id,
//           row.dataValues?.ticker_price,
//           row.dataValues?.angelonenewclosedprice, typeof row.dataValues?.angelonenewclosedprice,
//           "123456789"
//         );

//         dd_stock.update(
//           {
//             ticker_price: row.dataValues?.angelonenewclosedprice??0,
//             Timestamp: new Date(),
//           },
//           { where: { ticker_id: row.dataValues?.ticker_id } }
//         );
//       })
//     );

//     // const affectedUsers = await dd_user_stock.findAll({
//     //   where: { us_ticker_id: unequalTickerIds , user_id:ddStockTableWs.clients.userId},
//     // });

//     // const affectedUserIds = [
//     //   ...new Set(affectedUsers.map((user) => user.dataValues?.user_id)),
//     // ];

//     const ddStockResponse = ddStock.map((stock) => {
//       return {
//         created_at: stock.dataValues.created_at.toISOString(),
//         updated_at: stock.dataValues.updated_at.toISOString(),
//         dd_stock_id: stock.dataValues.dd_stock_id,
//         ticker_id: stock.dataValues.ticker_id,
//         ticker_name: stock.dataValues.ticker_name,
//         ticker_price: stock.dataValues.ticker_price,
//         ticker_exchange: stock.dataValues.ticker_exchange,
//       };
//     });
//     const initialMessage = JSON.stringify({
//       ddStock: ddStockResponse,
//     });

    
//     ddStockTableWs.clients.forEach((client) => {
//       if (
//         client.readyState === WebSocket.OPEN 
//       ) {
//         if(client.userId){
//            conosle.log("here is the client", client);
//           client.send(initialMessage);
//         }
//       }
//     });
//   } catch (err) {
//     console.error(`error in the ddStockWebSocket ${err}`);
//   }
// };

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
