
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_stock } = require("../../../models/stock/stockModel");
const { dd_stock_price_range } = require("../../../models/stock/stockPriceRangeModel");
const { convertToCurrency } = require("../../reuse/conversion");

let webSocket2POINT0 = null;
let processingWebSocket2POINT0Interval = null;

const startPanchPaisaWebSocketStreaming2POINT0 = async (accessToken, clientCode, bseSecurityCodeList, nseSecurityCodeList) => {
    try {

        webSocket2POINT0 = new WebSocket(`wss://openfeed.5paisa.com/feeds/api/chat?Value1=${accessToken}|${clientCode}`);

        const priceUpdateBuffer = new Map();
        let isProcessing = false;
        webSocket2POINT0.on("open", () => {
            console.log("Connected to 5Paisa WebSocket");
            const scripList = [
                ...bseCodes.map(code => `B|${code}`),
                ...nseCodes.map(code => `N|${code}`)
            ];


            const subscribeMsg = {
                Method: "SUBSCRIBE",
                Operation: "MarketData",
                ClientCode: clientCode,
                Token: jwtToken,
                ScripList: scripList,
            };

            webSocket2POINT0.send(JSON.stringify(subscribeMsg));

            processingWebSocket2POINT0Interval = setInterval(async () => {
                if (isProcessing || priceUpdateBuffer.size === 0) return;
                isProcessing = true;

                const updates = Array.from(priceUpdateBuffer.values());
                priceUpdateBuffer.clear();

                try {
                    const updatedTickerList = [];

                    for (const update of updates) {
                        const stockDetails = await dd_stock.findOne({
                            attributes: ["ticker_id", "stock_security_code"],
                            where: { stock_security_code: update.scripCode },
                            raw: true
                        });

                        if (stockDetails) {
                            const existing = await dd_stock_price_range.findOne({
                                attributes: ["upperCircuitPrice", "lowerCircuitPrice", "ticker_id"],
                                where: {
                                    ticker_id: stockDetails.ticker_id,
                                    deleted_stock: 0
                                },
                                raw: true
                            })

                            if (existing &&
                                (convertToCurrency(existing.upperCircuitPrice) !== convertToCurrency(update.uc) ||
                                    convertToCurrency(existing.lowerCircuitPrice) !== convertToCurrency(update.lc)
                                )
                            ) {
                                const [rowsUpdated] = await dd_stock_price_range.update({
                                    price: update.ltp,
                                    upperCircuitPrice: update.uc,
                                    lowerCircuitPrice: update.lc,
                                    updated_at: new Date(),
                                }, {
                                    where: {
                                        ticker_id: existing.ticker_id,
                                        deleted_stock: 0
                                    }
                                })

                                if (rowsUpdated > 0) {
                                    updatedTickerList.push(existing.ticker_id);
                                }
                            }
                        }
                    }
                    if (updatedTickerList.length > 0) {
                        await checkToConvertGttOrderToLimitOrder(updatedTickerList);
                    }
                } catch (err) {
                    console.error("5Paisa batch processing error:", err);
                } finally {
                    isProcessing = false;
                }
            }, 1000)
        });

        webSocket2POINT0.on('message', (rawData) => {
            try {
                const data = JSON.parse(rawData);

                const scripCode = data?.ScripCode;
                const ltp = convertToCurrency(data?.LTP);
                const uc = convertToCurrency(data?.UC);
                const lc = convertToCurrency(data?.LC);

                priceUpdateBuffer.set(scripCode, {
                    scripCode,
                    ltp,
                    uc,
                    lc
                });

                if (priceUpdateBuffer.size > 1000) {
                    webSocket2POINT0.refresh();
                }
            }
            catch (error) {
                console.error("Tick processing error:", err);
            }
        })

        webSocket2POINT0.on('close', () => {
            clearInterval(processingWebSocket2POINT0Interval);
            priceUpdateBuffer.clear();
            console.warn("5Paisa WebSocket closed");
        })

        webSocket2POINT0.on('error', (error) => {
            console.error("5Paisa WebSocket error:", error);
        })

    } catch (err) {
        console.error("Error in startFivePaisaWebSocketStreaming:", err);
        throw err;
    }
};


async function restartWebSocket2POINT0(userID) {
    try {

        const accessToken = await dd_broker.findOne({
            attributes: ["broker_other_details", "broker_api_credentials"],
            where: { broker_name: "5Paisa", reg_id: userID },
            raw: true
        })


        if (webSocket2POINT0) {
            webSocket2POINT0.close();
            webSocket2POINT0 = null;
        }
        if (processingWebSocket2POINT0Interval) {
            clearInterval(processingWebSocket2POINT0Interval);
            processingWebSocket2POINT0Interval = null;
        }

        const tickerList = await dd_stock_price_range.findAll({
            attributes: ["ticker_id"],
            where: {
                deleted_stock: 0
            },
            raw: true
        })

        const tickerIds = tickerList.map(t => t.ticker_id);

        if (tickerList.length > 0) {
            const stockDetails = await dd_stock.findAll({
                attributes: [
                    "ticker_name",
                    "ticker_id",
                    "stock_security_code",
                    "ticker_exchange",
                    "stock_isin_no",
                    "ticker_price",
                ],
                where: {
                    ticker_id: { [Op.in]: tickerIds }
                },
                group: ["stock_security_code"],
                raw: true,
            })

            const bseSecurityCodeList = stockDetails
                .filter((t) => t.ticker_exchange === "BSE")
                .map((t) => t.stock_security_code);

            const nseSecurityCodeList = stockDetails
                .filter((t) => t.ticker_exchange === "NSE")
                .map((t) => t.stock_security_code);

            await startPanchPaisaWebSocketStreaming2POINT0(accessToken?.broker_other_details?.accessToken, accessToken?.broker_api_credentials?.clientCode, bseSecurityCodeList, nseSecurityCodeList);
        }
    } catch (error) {
        console.log("error in restartWebSocket2POINT0", error);
        throw error;
    }
}

module.exports = {
    restartWebSocket2POINT0,
    startPanchPaisaWebSocketStreaming2POINT0
}