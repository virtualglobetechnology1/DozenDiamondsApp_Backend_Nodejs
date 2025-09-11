const fetch = require("node-fetch");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_stock } = require("../../models/stock/stockModel");
// const BASE_URL = "https://dh9hsj16-5000.inc1.devtunnels.ms"

const Redis = require("ioredis");
const { redisOptions } = require("../../util/redisConfig");


const redis = new Redis(redisOptions);

const getLatestStockPrice = async (tickerDetails) => {
    try {
        const { tickerId, ticker, exchange } = tickerDetails;

        // const latestPriceUrl = `${BASE_URL}/api/stock/latestPrice`
        // const requestBody = {
        //     ticker: ticker,
        //     exchange: exchange,
        //     tickerId: tickerId
        // };
        const tickerKey =   `${ticker.toUpperCase()}-${exchange.toUpperCase()}`;
        const price = await redis.hget('REALTIME_PRICE', tickerKey);
        // const response = await fetch(latestPriceUrl, {
        //     method: "POST",
        //     headers: { "Content-Type": "application/json" },
        //     body: JSON.stringify(requestBody),
        //     maxBodyLength: Infinity,
        // });

        // const responseData = await response.json();
        // console.log("getLatestStockPrice responsedata: ",responseData);
        // if (responseData.status == true) {
        //     return responseData.data.price;
        // }
        return price;
    } catch (error) {
        console.error("getLatestStockPrice error: ",error);
        throw error;
    }
}

const getUserSimulatedPrice = async (tickerId, userId) => {
    const priceData = await dd_user_stock.findOne({
        attributes: ["us_simulated_price"],
        where: {
            us_ticker_id: tickerId,
            user_id: userId,
            isDeleteUserStock: false,
        },
        raw: true,
    });
    return priceData?.us_simulated_price ?? null;
}

const getCurrentPriceBasedOnTradingMode = async (tradingMode, tickerData, userId) => {
    try {
        let currentPrice = null;
        if (tradingMode == "SIMULATION-PAPER") {
            currentPrice = await getUserSimulatedPrice(tickerData.tickerId, userId);
        }
        else if (tradingMode == "REALTIME-PAPER" || tradingMode == "REAL") {
            const stockDetails = await dd_stock.findOne({ attributes: ["ticker_name", "ticker_exchange"], where: { ticker_id: tickerData.tickerId }, raw: true });
            const tickerDetails = { tickerId: tickerData.tickerId, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
            currentPrice = await getLatestStockPrice(tickerDetails);
        }
       const currentPriceStr = String(currentPrice);
return currentPriceStr;
    } catch (error) {
        throw error;
    }
}
module.exports = {
    getLatestStockPrice,
    getUserSimulatedPrice,
    getCurrentPriceBasedOnTradingMode
}

// (async () => {
//   const parameter = { ticker: 'YESBANK', exchange: 'BSE', tickerId: 9844 };
//   const result = await getLatestStockPrice(parameter);
//   console.log("here is the result: ", result);
// })();
