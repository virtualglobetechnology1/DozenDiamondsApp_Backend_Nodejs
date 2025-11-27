const { dd_stock } = require("../../../models/stock/stockModel");
const { Op } = require("sequelize");
const { dd_stock_price_range } = require("../../../models/stock/stockPriceRangeModel");
const { checkToConvertGttOrderToLimitOrder } = require("../angelOneWebSocket/brokerWebSocketService");

let webSocket2POINT0 = null;
let processingWebSocket2POINT0Interval = null;

async function restartWebSocket2POINT0(uid, token) {
    try {

        if (webSocket2POINT0) {
            webSocket2POINT0.close();
            webSocket2POINT0 = null;
        }

        if (processingWebSocket2POINT0Interval) {
            clearInterval(processingWebSocket2POINT0Interval)
            processingWebSocket2POINT0Interval = null;
        }

        const tickerList = await dd_stock_price_range.findAll({
            attributes: ["ticker_id"],
            where: { deleted_stock: 0 },
            raw: true,
        })

        const tickerIds = tickerList.map(t => t.ticker_id);

        if (tickerIds.length === 0) {
            console.log("No active tickers for Shoonya subscription.");
            return;
        }


        const stockDetails = await dd_stock.findAll({
            attributes: [
                "ticker_name",
                "ticker_id",
                "stock_security_code",
                "stock_isin_no",
                "ticker_exchange",
                "ticker_price"
            ],
            where: { ticker_id: { [Op.in]: tickerIds } },
            raw: true,
        });

        const bsetokens = stockDetails
            .filter(s => s.ticker_exchange == "BSE" && !!s.stock_security_code)
            .map(s => `BSE|${s.stock_security_code}`);

        const nsetokens = stockDetails
            .filter(s => s.ticker_exchange == "NSE" && !!s.stock_security_code)
            .map(s => `NSE|${s.stock_security_code}`)


        await startShoonyaSmartWSStreaming2POINT0(uid, token, bsetokens, nsetokens)


    } catch (error) {
        console.log("error in restartWebSocket2POINT0", error);
        throw error;
    }
}

const startShoonyaSmartWSStreaming2POINT0 = async (uid, token, bseSecurityCodeList, nseSecurityCodeList) => {
    return new Promise((resolve) => {
        try {
            webSocket2POINT0 = new WebSocket("wss://api.shoonya.com/NorenWSTP/")
            const priceUpdateBuffer = new Map();
            let isProcessing = false;
            let heartbeatInterval = null;

            webSocket2POINT0.on("open", () => {
                const loginPayload = {
                    t: "c",
                    uid,
                    actid: uid,
                    susertoken: token,
                    source: "API",
                }
                webSocket2POINT0.send(JSON.stringify(loginPayload))
            })

            webSocket2POINT0.on("message", async (raw) => {
                let msg;
                try { msg = JSON.parse(raw.toString()); } catch { return; }

                if (msg.t == "ck" && msg.s == "OK") {
                    if (!heartbeatInterval) {
                        heartbeatInterval = setInterval(() => {
                            try { webSocket2POINT0?.send(JSON.stringify({ t: "t" , k })); } catch { }
                        }, 15000)
                    }
                }

                const subscribe = (tokens) => {
                    if (!tokens || tokens.length == 0) return;
                    const chunk = 200;
                    for (let i = 0; i < tokens.length; i += chunk) {
                        const slice = tokens.slice(i, i + chunk);
                        const k = slice.join("#")
                        webSocket2POINT0.send(JSON.stringify({ t: "t", k }))
                    }
                }

                subscribe(bseSecurityCodeList);
                subscribe(nseSecurityCodeList);

                processingWebSocket2POINT0Interval = setInterval(async () => {
                    try {
                        if (isProcessing || priceUpdateBuffer.size == 0) return;
                        isProcessing = true;

                        const updates = Array.from(priceUpdateBuffer.values())
                        priceUpdateBuffer.clear();

                        const updatedCircuitLimitTickerIdList = [];

                        for (const update of updates) {
                            const stockDetails = await dd_stock.findOne({
                                attributes: ["ticker_id", "stock_security_code"],
                                where: { stock_security_code: update.tokenStr }, // token as string
                                raw: true,
                            })

                            if (!stockDetails) continue;

                            const existing = await dd_stock_price_range.findOne({
                                attributes: ["upperCircuitPrice", "lowerCircuitPrice", "ticker_id"],
                                where: { ticker_id: stockDetails.ticker_id, deleted_stock: 0 },
                                raw: true
                            })

                            if (!existing) continue;

                            const oldUC = convertToCurrency(existing.upperCircuitPrice);
                            const oldLC = convertToCurrency(existing.lowerCircuitPrice);
                            const newUC = convertToCurrency(update.upperCircuit);
                            const newLC = convertToCurrency(update.lowerCircuit);

                            if (oldUC !== newUC || oldLC !== newLC) {
                                const [rows] = await dd_stock_price_range.update(
                                    {
                                        price: update.lastTradedPrice,
                                        upperCircuitPrice: update.upperCircuit,
                                        lowerCircuitPrice: update.lowerCircuit,
                                        updated_at: new Date()
                                    },
                                    { where: { ticker_id: existing.ticker_id, deleted_stock: 0 } }
                                );

                                if (rows > 0) {
                                    updatedCircuitLimitTickerIdList.push(existing.ticker_id)
                                }
                            }
                        }

                        if (updatedCircuitLimitTickerIdList.length > 0) {
                            await checkToConvertGttOrderToLimitOrder(updatedCircuitLimitTickerIdList)
                        }
                    } catch (err) {
                        console.error("Shoonya batch processing error:", err);
                    } finally {
                        isProcessing = false;
                    }
                }, 1000);
                return;
            })

            if (msg.t && (msg.t == "tk" || msg.t == "tf" || msg.lp || msg.uc || msg.lc)) {
                try {
                    const tokenStr = (msg.token || "").toString();
                    if (!tokenStr) return;

                    const lastTradedPrice = Number(msg.lp);
                    const upperCircuit = Number(msg.uc);
                    const lowerCircuit = Number(msg.lc);

                    if (Number.isFinite(lastTradedPrice)) {
                        priceUpdateBuffer.set(tokenStr, {
                            tokenStr,
                            lastTradedPrice,
                            upperCircuit,
                            lowerCircuit,
                            raw: msg,
                        })
                    }

                    if(priceUpdateBuffer.size > 2000){
                        console.warn("Shoonya price buffer exceeded 2000 entries")
                    }
                }catch(e){
                     console.error("Shoonya tick parse error:", e, msg);
                }
            }

        } catch (error) {
            console.log("error in startShoonyaSmartWSStreaming2POINT0", error)
            throw error;
        }


        webSocket2POINT0.on("close",() =>{
            if(heartbeatInterval) clearInterval(heartbeatInterval);
             heartbeatInterval = null

             if(processingWebSocket2POINT0Interval){
                clearInterval(processingWebSocket2POINT0Interval)
                shoonyaProcessingInterval = null
             }

              console.log("Shoonya WebSocket closed");

        })

        webSocket2POINT0.on("error", (err) => {
        console.error("Shoonya WS error:", err);
      });

      resolve();
    })
}

module.exports = {
    restartWebSocket2POINT0
}