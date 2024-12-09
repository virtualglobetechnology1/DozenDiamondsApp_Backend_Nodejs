
const { dd_watchlist } = require("../../models/stock/watchListModel");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const { dd_user_configurations, dd_selected_stocks } = require("../../util/associations");
const { getLtpStockListByTokenSymbolsAngelOne } = require("../brokerApis/brokesltpMethods");
const { successResponse, errorResponse } = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");

const  axios = require('axios');


const addStockInWatchList = async (req, res) => {
  try {
      const userId = Number(req.params.id);
      const { ss_id } = req.body;


      for (const stock of ss_id) {
       
       const selectedStocks = await dd_selected_stocks.findOne({
        where: { ss_id: stock },
        raw: true,
       })
         
       const alreadyExists = await dd_watchlist.findOne({
        where: { wl_reg_id: userId, wl_ticker_id: selectedStocks?.ss_ticker_id , wl_security_code: selectedStocks?.ss_security_code ,wl_removed:0},
        raw: true,
       })
     
       if(alreadyExists){
        return successResponse(res, 400, "Stock already added in WatchList", {
          description: "The Stock was already added in WatchList.",
          suggestion:
            "Check the stock you already selected or not. or contact support for assistance.",
        });
       }else{
        await dd_watchlist.create({
          wl_reg_id: userId,
          wl_ticker_id: selectedStocks?.ss_ticker_id,
          wl_security_code: selectedStocks?.ss_security_code,
          wl_ticker: selectedStocks?.ss_ticker,
          wl_isin_no: selectedStocks?.ss_isin_no,
          wl_exchange: selectedStocks?.ss_exchange,
          wl_simulated_price:selectedStocks?.ss_simulated_price ,
          wl_ltp_provided_by_broker: selectedStocks?.ss_ltp_provided_by_broker,
        });
      }
    }
  
      return successResponse(res, 200, "Stocks added to watchlist successfully.");
    } catch (error) {
      console.error("Error adding stock to watchlist:", error);
      errorResponse(res, 500, "Internal Server Error", { error: error.message });
    }
  };


// const addStockInWatchList = async (req, res) => {
//   try {
//     const userId = Number(req.params.id);
//     const { ticker_id: stockIds } = req.body; // Destructure ss_id array from request body

   

//     if (!Array.isArray(stockIds) || stockIds.length === 0) {
//       return errorResponse(res, 400, "Invalid input", {
//         description: "ss_id must be a non-empty array of stock IDs.",
//       });
//     }

//     let stockAlreadyAdded = false;

//     for (const stockId of stockIds) {
//       // Fetch selected stock details
//       const selectedStock = await dd_ticker_list.findOne({
//         where: { ticker_id: stockId },
//         raw: true,
//       });


//       console.log("selectedStock", selectedStock);
      

//       // If no stock is found, continue to the next iteration
//       if (!selectedStock) continue;

//       // Check if the stock already exists in the user's watchlist
//       const alreadyExists = await dd_watchlist.findOne({
//         where: {
//           wl_reg_id: userId,
//           wl_ticker_id: selectedStock?.ticker_id,
//           wl_security_code: selectedStock?.ticker_security_code,
//           wl_removed: 0,
//         },
//         raw: true,
//       });

//       // If the stock already exists, set the flag and continue
//       if (alreadyExists) {
//         stockAlreadyAdded = true;
//         continue;
//       }
//       const tickerDetails = await getLtpStockListByTokenSymbolsDynamic([selectedStock?.ticker_security_code], userId);

//       // Add the stock to the watchlist
//       await dd_watchlist.create({
//         wl_reg_id: userId,
//         wl_ticker_id: selectedStock?.ticker_id,
//         wl_security_code: selectedStock?.ticker_security_code,
//         wl_ticker: selectedStock?.ticker,
//         wl_isin_no: selectedStock?.ticker_isin_no,
//         wl_exchange: selectedStock?.ticker_exchange,
//         wl_simulated_price: tickerDetails?.fetched[0].ltp ,
//         wl_ltp_provided_by_broker:tickerDetails?.fetched[0].ltp  ,
//       });
//     }

//     // Send response after processing all stocks
//     if (stockAlreadyAdded) {
//       return successResponse(res, 200, "Same stocks were already added to the watchlist", {
//         description: "Same stocks were already in the WatchList.",
//         suggestion: "Check the stocks you already selected, or contact support for assistance.",
//       });
//     }

//     return successResponse(res, 200, "Stocks added to watchlist successfully.");
//   } catch (error) {
//     console.error("Error adding stock to watchlist:", error);
//     return errorResponse(res, 500, "Internal Server Error", { error: error.message });
//   }
// };

  
      
  


  const fetchStocksInWatchList = async (req, res) => {
    try {
      const userId = Number(req.params.id);
      console.log("userId", userId);
  
      // Fetch trading mode for the user
      const tradingMode = await dd_user_configurations.findOne({
        attributes: ["trading_mode"],
        where: { reg_id: userId },
        raw: true,
      });
  
      if (!tradingMode) {
        return successResponse(res, 404, "User configuration not found");
      }
  
      console.log("tradingMode", tradingMode, tradingMode?.trading_mode);
  
      // Determine which attribute to return based on trading_mode
      const priceAttribute =
        tradingMode?.trading_mode === "SIMULATION-PAPER"
          ? "wl_simulated_price"
          : "wl_ltp_provided_by_broker";
  
      console.log("priceAttribute", priceAttribute);
  
      // Fetch watchlist with the selected price attribute
      const watchList = await dd_watchlist.findAll({
        attributes: [
            "wl_ticker_id",
            "wl_id",
            "wl_isin_no",
          "wl_security_code",
          "wl_ltp_provided_by_broker",
          priceAttribute // Include the price attribute based on trading mode
        ],
        where: { wl_reg_id: userId , wl_removed:0},
        raw: true,
      });
  
     
  
      if (watchList.length === 0) {
        return successResponse(res, 200, "No stocks in watchlist", []);
      }
  
      // For each stock in the watchlist, fetch ticker details
      const enrichedWatchList = await Promise.all(
        watchList.map(async (stock) => {
          const { wl_security_code } = stock;
  
          // Fetch ticker details for each stock
          const tickerDetails = await dd_ticker_list.findOne({
            attributes: [
                "ticker_id",
              "ticker_security_code",
              "ticker_exchange",
              "ticker_issuer_name",
              "ticker"
            ],
            where: { ticker_security_code: wl_security_code },
            raw: true,      
          });
      console.log("tickerDetails", tickerDetails);
      
          return {
            ...stock,
            exchange: tickerDetails?.ticker_exchange || "Not Found",
            issuer_name: tickerDetails?.ticker_issuer_name || "Not Found",
            wl_ticker: tickerDetails?.ticker || "Not Found",
            tradingMode: tradingMode?.trading_mode,
          };
        })
      );
  
     
  
      return successResponse(res, 200, "Success", enrichedWatchList);
    } catch (error) {
      console.error("Error fetching stocks in watchlist:", error);
      errorResponse(res, 500, "Internal Server Error", { error: error.message });
    }
  };
  
//   const fetchBrokerPrice = async (securityCode) => {
//     try {
//       const response = await axios.get(`https://broker-api.com/prices/${securityCode}`);
//       if (response.data && response.data.price) {
//         return response.data.price;
//       }
//       return null;
//     } catch (error) {
//       console.error(`Error fetching broker price for ${securityCode}:`, error);
//       return null;
//     }
//   };
  const removeStockInWatchList = async (req, res) => {
    try {
      const requestData = req.body;
      const userId = convertToUnits(req.params.id);
    
      const wl_id = requestData.wl_id;
      const tickerId = requestData.tickerId;
      const istickerIdPresentInWatchList = await dd_watchlist.findOne({
        where: { wl_reg_id: userId, wl_ticker_id: tickerId },
        raw: true,
      });

      if (istickerIdPresentInWatchList == null) {
        return errorResponse(res, 404, "Ticker not found", {
          description: "Invalid ticker ID.",
          suggestion: "Check the ticker id or contact support for assistance.",
        });
      }
      const isWatchListRemoved = await dd_watchlist.update(
        { wl_removed: 1 },
        { where: { wl_reg_id: userId,wl_id:wl_id } }
      );
      return successResponse(res, 200, "Stock removed successfully", isWatchListRemoved);
    } catch (error) {
      errorResponse(res, 500);
    }
  };

  module.exports = { fetchStocksInWatchList,removeStockInWatchList ,addStockInWatchList };