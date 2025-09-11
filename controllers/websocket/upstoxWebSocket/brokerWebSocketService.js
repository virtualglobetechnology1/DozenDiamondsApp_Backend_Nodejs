// const { dd_stock } = require("../../../models/stock/stockModel");
// const { dd_stock_price_range } = require("../../../models/stock/stockPriceRangeModel");
// const { convertToCurrency } = require("../../reuse/conversion");
// const { checkToConvertGttOrderToLimitOrder } = require("../angelOneWebSocket/brokerWebSocketService");


// let webSocket2POINT0 = null;
// let processingWebSocket2POINT0Interval = null;

// async function restartWebSocket2POINT0(userId, token) {
//     try {
//         if (webSocket2POINT0) {
//             webSocket2POINT0.close();
//             webSocket2POINT0 = null;
//         }

//         if (processingWebSocket2POINT0Interval) {
//             clearInterval(processingWebSocket2POINT0Interval)
//             processingWebSocket2POINT0Interval = null;
//         }

//         const tickerList = await dd_stock_price_range.findAll({
//             attributes: ["ticker_id"],
//             where: { deleted_stock: 0 },
//             raw: true,
//         })

//         const tickerIds = tickerList.map(t => t.ticker_id);

//         if (tickerIds.length === 0) {
//             console.log("No active tickers for Shoonya subscription.");
//             return;
//         }

//         const stockDetails = await dd_stock.findAll({
//             attributes: [
//                 "ticker_name",
//                 "ticker_id",
//                 "stock_security_code",
//                 "stock_isin_no",
//                 "ticker_exchange",
//                 "ticker_price"
//             ],
//             where: { ticker_id: { [Op.in]: tickerIds } },
//             raw: true,
//         })

//         const bsetokens = stockDetails
//             .filter(s => s.ticker_exchange == "BSE" && !!s.stock_isin_no)
//             .map(s => `BSE_EQ|${s.stock_isin_no}`);

//         const nsetokens = stockDetails
//             .filter(s => s.ticker_exchange == "NSE" && !!s.stock_isin_no)
//             .map(s => `NSE_EQ|${s.stock_isin_no}`)

//         await startUpstoxWSStreaming2POINT0(userId, token, bsetokens, nsetokens)

//     } catch (error) {
//         console.log("error in restartWebSocket2POINT0", error);
//         throw error;
//     }
// }

// const startUpstoxWSStreaming2POINT0 = async (user_id, accessToken, bsetokens, nsetokens) => {
//     return new Promise((resolve) => {
//         try {
//             webSocket2POINT0 = new WebSocket("wss://api.upstox.com/v2/feed/market-data-feed/authorize", {
//                 headers: {
//                     Authorization: `Bearer ${accessToken}`
//                 }
//             });

//             const instrumentKeys = Array.from(new Set([...(bsetokens || []), ...(nsetokens || [])]));

//             const priceUpdateBuffer = new Map();
//             let isProcessing = false;
//             let heartbeatInterval = null;

//             webSocket2POINT0.on("open", () => {
//                 console.log("✅ Upstox WS connected for user:", user_id);

//                 if (instrumentKeys.length > 0) {
//                     const subPayload = {
//                         guid: "upstox-feed-" + Date.now(),
//                         method: "sub",
//                         data: {
//                             mode: "full",
//                             instrumentKeys
//                         }
//                     }
//                     webSocket2POINT0.send(JSON.stringify(subPayload));
//                 }

//                 if (!heartbeatInterval) {
//                     heartbeatInterval = setInterval(() => {
//                         try {
//                             webSocket2POINT0?.ping();
//                         } catch { }
//                     }, 15000)
//                 }
//             });

//             webSocket2POINT0.on("message", async (raw) => {
//                 let msg;
//                 try {
//                     msg = JSON.parse(raw.toString());
//                 } catch {
//                     return;
//                 }

//                 if (msg.type == "ping") return
//                 if (msg.type === "feed" && msg.data) {
//                     try {
//                         const ticks = Array.isArray(msg.data) ? msg.data : [msg.data];

//                         for(const tick of ticks){
//                             try {
//                                 const tokenStr = String(tick.instrument_token || tick.instrument_key || "");
//                                 if(!tokenStr)continue;
//                                 const lastTradedPrice = Number(tick.last_price);
//                                 const upperCircuit = Number(tick.upper_circuit_limit);
//                                 const lowerCircuit = Number(tick.lower_circuit_limit);

//                                 if(Number.isFinite(lastTradedPrice)){
//                                     priceUpdateBuffer.set(tokenStr,{
//                                         tokenStr,lastTradedPrice,upperCircuit,lowerCircuit,raw:tick
//                                     });
//                                 }
//                             } catch (e) {
//                                 console.error("Upstox tick parse error:", e, tick);
//                             }
//                         }

//                     } catch (e) {
//                         console.error("Upstox tick parse error:", e, msg);
//                     }
//                         if (priceUpdateBuffer.size > 2000) {
//                             console.warn("⚠️ Upstox price buffer exceeded 2000 entries")
//                         }

//                 }
//             });

//             processingWebSocket2POINT0Interval = setInterval(async () => {
//                 try {
//                     if (isProcessing || priceUpdateBuffer.size === 0) return;
//                     isProcessing = true;


//                     const updates = Array.from(priceUpdateBuffer.values())
//                     priceUpdateBuffer.clear();

//                     const updatedCircuitLimitTickerIdList = [];

//                     for (const update of updates) {

//                         const [exchPart , secCode ] = String(update.tokenStr).split("|");
//                          if (!exchPart || !secCode) continue;

//                            const exchange = exchPart.startsWith("NSE") ? "NSE" : "BSE";

//                         const stockDetails = await dd_stock.findOne({
//                             attributes: ["ticker_id", "stock_security_code", "ticker_exchange"],
//                             where: { ticker_exchange: exchange , stock_security_code: secCode },
//                             raw: true,
//                         })

//                         if (!stockDetails) continue;

//                         const existing = await dd_stock_price_range.findOne({
//                             attributes: ["upperCircuitPrice", "lowerCircuitPrice", "ticker_id"],
//                             where: { ticker_id: stockDetails.ticker_id, deleted_stock: 0 },
//                             raw: true,
//                         })

//                         if (!existing) continue;

//                         const oldUC = convertToCurrency(existing.upperCircuitPrice);
//                         const oldLC = convertToCurrency(existing.lowerCircuitPrice);
//                         const newUC = convertToCurrency(update.upperCircuit);
//                         const newLC = convertToCurrency(update.lowerCircuit);

//                         if (oldUC !== newUC || oldLC !== newLC) {
//                             const [rows] = await dd_stock_price_range.update(
//                                 {
//                                     price: update.lastTradedPrice,
//                                     upperCircuitPrice: update.upperCircuit,
//                                     lowerCircuitPrice: update.lowerCircuit,
//                                     updated_at: new Date(),
//                                 },
//                                 { where: { ticker_id: existing.ticker_id, deleted_stock: 0 } }
//                             )

//                             if (rows > 0) {
//                                 updatedCircuitLimitTickerIdList.push(existing.ticker_id)
//                             }
//                         }
//                     }

//                     if (updatedCircuitLimitTickerIdList.length > 0) {
//                         await checkToConvertGttOrderToLimitOrder(updatedCircuitLimitTickerIdList);
//                     }

//                 } catch (error) {
//                     console.error("Upstox batch processing error:", err);
//                 } finally {
//                     isProcessing = false;
//                 }
//             }, 1000);


//             webSocket2POINT0.on("close", () => {
//                 if (heartbeatInterval) clearInterval(heartbeatInterval)
//                 heartbeatInterval = null;

//                 if (processingWebSocket2POINT0Interval) {
//                     clearInterval(processingWebSocket2POINT0Interval)
//                     processingWebSocket2POINT0Interval = null;
//                 }

//                 console.log("❌ Upstox WebSocket closed")
//             })

//             webSocket2POINT0.on("error", (err) => {
//                 console.error("Upstox WS error:", err);
//             })

//             resolve();
//         } catch (error) {
//             console.error("Error in startUpstoxSmartWSStreaming2POINT0:", error);
//             throw error;
//         }

//     })
// };

// module.exports = {
//     restartWebSocket2POINT0
// }