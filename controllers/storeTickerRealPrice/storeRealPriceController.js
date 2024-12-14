const { errorResponse, successResponse } = require("../errorhandler/responseHandler")
const { fetchGivenTickerSecurityCode } = require("./storeRealPriceMethods")
const fs = require('fs');
const csv = require('csv-parser');
const { getLtpStockListByTokenSymbols } = require("../smartAPIs/smartApiFunctions");
const { TOTP } = require("totp-generator");
const {
    SmartAPI,
    WebSocket,
    WebSocketClient,
    WebSocketV2,
} = require("smartapi-javascript");
let smart_api = new SmartAPI({
    api_key: "1eJAppsH", // PROVIDE YOUR API KEY HERE
    // OPTIONAL : If user has valid access token and refresh token then it can be directly passed to the constructor.
    // access_token: "YOUR_ACCESS_TOKEN",
    // refresh_token: "YOUR_REFRESH_TOKEN"
})
const { connectAngelOneWebSocketToStoreRealPrice } = require("./websocketMethodsToStoreRealPrice");

const fetchStockNames = async (filePath) => {
    return new Promise((resolve, reject) => {
        const tickerSymbols = [];

        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (row) => {
                // Normalize keys to ensure proper format
                const normalizedRow = {};
                for (const key in row) {
                    const normalizedKey = key.trim().replace(/^['"]|['"]$/g, ''); // Remove quotes from keys
                    normalizedRow[normalizedKey] = row[key];
                }
                tickerSymbols.push(normalizedRow);
            })
            .on('end', () => {
                resolve(tickerSymbols);
            })
            .on('error', (error) => {
                reject(error);
            });
    });
};
const storeTickerPricesInDb = async (req, res) => {

    try {
        const filePath = './Stock_name.csv';
        const tickerSymbols = await fetchStockNames(filePath)
        // console.log("tickerSymbols", tickerSymbols)
        const finaleTickerSymbols = []
        for (let i = 0; i < tickerSymbols.length; i++) {
            if (tickerSymbols[i]?.Name) { // Check if `Name` exists
                finaleTickerSymbols.push(tickerSymbols[i].Name);
            } else {
                console.warn(`Row ${i + 1} is missing a 'Name' property.`);
            }
        }
        // console.log("finaleTickerSymbols", finaleTickerSymbols)
        const tickerSecurityCodeList = await fetchGivenTickerSecurityCode(finaleTickerSymbols)
        // fetch ltp all NSE BSE stocks

        const token = TOTP.generate("GR5YYZHP2HBEVJ3Q2S4NMNYU2Y");
        const sessionData = await smart_api
            .generateSession("P481181", "2023", `${token.otp}`)
            .catch((err) => {
                console.error("Session generation error:", err);
                return null;
            });
        // console.log("sessionData", sessionData)
        if (sessionData) {
            const { jwtToken, feedToken } = sessionData.data;
            await connectAngelOneWebSocketToStoreRealPrice(jwtToken, feedToken, tickerSecurityCodeList.BSE, tickerSecurityCodeList.NSE)
        }
        // const fetched = await getLtpStockListByTokenSymbols(tickerSecurityCodeList.BSE, tickerSecurityCodeList.NSE)
        // console.log("fetched", fetched)
        return successResponse(res, 200, "Success")
    } catch (error) {
        return errorResponse(res, 500, "Server Error", error)
    }
}


module.exports = { storeTickerPricesInDb }