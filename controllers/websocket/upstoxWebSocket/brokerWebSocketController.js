// const { WebSocket } = require("ws");
// const axios = require("axios")
// const { dd_orders } = require("../../../models/order/orderModel");
// const { fetchLadderDetails, limitOrderToGtt } = require("../angelOneWebSocket/brokerWebSocketMethods");
// const { fetchOrderDetailsbyUniqueID } = require("../panchPaisaWebSocket/brokerWebSocketMethod");
// const { convertToUnits } = require("../../reuse/conversion");
// const { cancelGTTRealOrder, cancelRealOrder, createBuyOrderTradeRelation, updateBuyOrderTradeRelation } = require("../../order/orderMethods");
// const { createRealTradingOrder } = require("../angelOneWebSocket/brokerWebSocketService");
// const TradingService = require("../../../broker/tradingService");
// const { dd_broker } = require("../../../models/broker/brokerModel");
// const { dd_stock_price_range } = require("../../../models/stock/stockPriceRangeModel");
// const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
// const { create_user_activity } = require("../../activity/activityMethods");
// const { dd_orders_trades } = require("../../../models/ordersTrades/ordersTradesModel");

// const userSockets = {};
// const userSocketConnecting = {};
// const upstoxWebSocketOrderStatus = async (user_id) => {
//     try {
//         console.log("user_id", user_id)
//         if (!user_id) {
//             console.log("userId not found.......");
//             return;
//         }

//         const dd_broker_details = await dd_broker.findOne({
//             where: { reg_id: user_id, broker_name: "UPSTOX" },
//             raw: true,
//         })

//         if (!dd_broker_details || !dd_broker_details.broker_other_details) {
//             throw new BadRequestError("Authorization token not found.");
//         }

//         const accessToken = dd_broker_details.broker_other_details.access_token;
//         if (!accessToken) {
//             throw new BadRequestError("Access token missing in broker details.");
//         }

//         const resp = await axios.get(
//             "https://api.upstox.com/v2/feed/portfolio-stream-feed/authorize?update_types=order",
//             {
//                 headers: {
//                     Authorization: `Bearer ${accessToken}`,
//                     maxRedirects: 0,
//                     validateStatus: (s) => s >= 200 && s < 400
//                 },
//             }
//         );

//         console.log(resp, "resp499")

//         if (!resp.data || !resp.data.data || !resp.data.data.authorized_redirect_uri ) {
//             throw new Error("Failed to get authorized WebSocket URL from Upstox");
//         }

//         const wsUrl = resp.data.data.authorized_redirect_uri ;
//         console.log("Connecting to Upstox WS:", wsUrl);

//         const ws = new WebSocket(wsUrl)

//         ws.on("open", () => {
//             console.log("WebSocket connection opened for upstox Order Status")
//             ws.clientId = user_id;
//             userSockets[user_id] = ws;
//             delete userSocketConnecting[user_id];
//         })

//         ws.on("message", async (data) => {
//             try {
//                 const response = JSON.parse(data);
//                 console.log("WebSocket message received:", response);
//                 await handleExchangeOrder(response)
//                 if (response.status) {
//                     await handleUpstoxOrderStatus(response.status, response, ws.clientId)
//                 }
//             } catch (error) {
//                 console.error("Error parsing WebSocket message:", error);
//             }
//         })

//         ws.on("error", (err) => {
//             console.error("❌ WebSocket error:", err.message);
//         });

//         ws.on("close", () => {
//             console.log("🔌 WebSocket connection closed");
//         });
//     } catch (error) {
//         throw error;
//     }
// }

// const handleExchangeOrder = async (response) => {
//     try {
//         const orderDetail = await dd_orders.findOne({ where: { broker_uid: response?.RemoteOrderId }, raw: true })

//         if (orderDetail?.broker_order_id == 0) {
//             return dd_orders.update({
//                 broker_order_id: String(response?.ExchOrderID)
//             }, { where: { broker_uid: response?.RemoteOrderId } })
//         }
//         return true
//     } catch (error) {
//         throw error
//     }
// }


// async function handleUpstoxOrderStatus(orderStatus, response, user_id) {
//     try {
//         const brokerOrderId = response?.tag;
//         console.log("brokerOrderId80", brokerOrderId)
//         const orderObject = await fetchOrderDetailsbyUniqueID(brokerOrderId)
//         console.log("orderObject82", orderObject)
//         const ladderDetails = await fetchLadderDetails(orderObject?.order_ladder_id)
//         console.log(ladderDetails, "ladderDetails84")

//         switch (orderStatus.toLowerCase()) {
//             case "put order req received":
//             case "open":
//             case "validating":
//             case "trigger pending":
//                 console.log("Order is pending:", response)
//                 await handlePartialFilledOrder(orderObject, ladderDetails, response, user_id);
//                 break;
//             case "cancel pending":
//             case "cancelled":
//                 console.log("Order is cancelled:", response)
//                 await handleCancelOrderByBroker(orderObject);
//                 break;
//             case "rejected":
//                 console.log("Order is rejected:", response)
//                 await handleRejectedOrder(orderObject, ladderDetails, response, user_id);
//                 break;
//             case "complete":
//                 console.log("Order is complete:", response)
//                 await handlePanchPaisaCompletedOrder(orderObject, ladderDetails, "socket", user_id)
//                 break;
//             case "modify pending":
//             case "modified":
//                 console.log("Order modification in progress:", response);
//                 break;
//             default:
//                 console.log("⚠️ Unknown order status received:", orderStatus, response)
//         }

//     } catch (error) {
//         throw error
//     }
// }

// const handlePartialFilledOrder = async (orderObject, ladderDetails, response, userId) => {
//     try {
//         console.log("orderObject__handlePartialFilledOrder", orderObject);
//         const orderUnits = convertToUnits(orderObject.order_units);
//         if (orderObject && orderObject.order_user_id == userId) {// order already exist
//             const totalOfFilledAndUnfilledShares = convertToUnits(response?.orderData?.filledshares) + convertToUnits(response?.orderData?.unfilledshares)
//             const alreadyFilledShares = Math.abs(orderUnits) - totalOfFilledAndUnfilledShares;
//             const closeUnits = alreadyFilledShares + convertToUnits(response?.orderData?.filledshares);
//             const executedUnits = closeUnits;
//             const unfilledUnits = Math.abs(orderUnits) - Math.abs(executedUnits);

//             const ladderStepSize = convertToCurrency(ladderDetails.lad_step_size);
//             const ladderOrderSize = convertToCurrency(ladderDetails.lad_default_buy_sell_quantity);
//             if (orderObject && orderObject.order_user_id == userId && Math.abs(orderUnits) !== unfilledUnits) {
//                 // check order type e.g sell order
//                 if (orderObject.order_type == "SELL") {
//                     // check corresponding order if it's unit equal to order size then cancel buy order and create order at sellOrder price - stepsize
//                     const correspondingBuyOrder = await dd_orders.findOne({
//                         where: {
//                             order_type: "BUY",
//                             order_status: "OPEN",
//                             order_ladder_id: orderObject.order_ladder_id,
//                             isDeletedOrders: false,
//                             previous_ladder_order_id: orderObject.previous_ladder_order_id,
//                             order_follow_up: "Buy&Sell"
//                         },
//                         raw: true
//                     });

//                     console.log("correspondingBuyOrder", correspondingBuyOrder);

//                     if (correspondingBuyOrder) {
//                         if (Math.abs(convertToUnits(correspondingBuyOrder.order_units)) == convertToUnits(ladderOrderSize)) {
//                             try {
//                                 if (correspondingBuyOrder.broker_gtt_id) {
//                                     await cancelGTTRealOrder(correspondingBuyOrder);
//                                 } else {
//                                     await cancelRealOrder(correspondingBuyOrder);
//                                 }

//                                 const buyOrderObject = {
//                                     order_type: "BUY",
//                                     order_status: "OPEN",
//                                     order_ladder_name: correspondingBuyOrder.order_ladder_name,
//                                     order_user_id: correspondingBuyOrder.order_user_id,
//                                     order_position_id: correspondingBuyOrder.order_position_id,
//                                     order_ladder_id: correspondingBuyOrder.order_ladder_id,
//                                     order_automated: 1,
//                                     order_open_price: convertToCurrency(correspondingBuyOrder.order_open_price) + ladderStepSize,
//                                     order_trading_mode: correspondingBuyOrder.order_trading_mode,
//                                     order_units: convertToUnits(executedUnits),
//                                     order_closed_units: correspondingBuyOrder.order_closed_units,
//                                     order_cash_gain: 0,
//                                     order_realized_profit: 0,
//                                     order_exchange: correspondingBuyOrder.order_exchange,
//                                     order_ticker_id: correspondingBuyOrder.order_ticker_id,
//                                     order_stock_name: correspondingBuyOrder.order_stock_name,
//                                     previous_ladder_order_id: correspondingBuyOrder.previous_ladder_order_id,
//                                     cumulative_executed_orders:
//                                         correspondingBuyOrder?.cumulative_executed_orders + 1 || 0,
//                                     order_settled_trade_units: 0,
//                                     order_unsettled_trade_units: 0,
//                                     order_lad_unsold_stocks_cash_gain: 0.0,
//                                 };

//                                 const createOrderList = await createRealTradingOrder(buyOrderObject);
//                                 const previousTrade = await dd_trades.findOne({
//                                     attributes: ["trade_id"],
//                                     where: {
//                                         trade_user_id: correspondingBuyOrder.order_user_id,
//                                         trade_ladder_id: ladderDetails.lad_id,
//                                         trade_status: "UNSETTLED",
//                                         trade_type: "BUY",
//                                     },
//                                     raw: true,
//                                     order: [["trade_id", "DESC"]],
//                                 });

//                                 await createBuyOrderTradeRelation(
//                                     createOrderList,
//                                     ladderDetails,
//                                     previousTrade.trade_id,
//                                 );

//                                 // after this modify sell order close units in database
//                                 await dd_orders.update(
//                                     { order_closed_units: -convertToUnits(executedUnits) },
//                                     { where: { order_id: orderObject.order_id } }
//                                 )
//                             } catch (error) {
//                                 console.log("error in handlePartialFilledOrder", error);
//                             }
//                         }
//                         else if (Math.abs(convertToUnits(correspondingBuyOrder.order_units)) < convertToUnits(ladderOrderSize)) {
//                             try {
//                                 // modify buy order
//                                 const user = { broker: "UPSTOX", userId: correspondingBuyOrder.order_user_id };
//                                 const tradingService = new TradingService(user);
//                                 correspondingBuyOrder.order_units = executedUnits;

//                                 let modifyResponse = {};
//                                 if (correspondingBuyOrder.broker_gtt_id) {
//                                     modifyResponse = await tradingService.modifyGttOrder(correspondingBuyOrder);
//                                 } else {
//                                     modifyResponse = await tradingService.modifyOrder(correspondingBuyOrder);
//                                 }

//                                 if (modifyResponse?.status == true) {
//                                     await dd_orders.update(
//                                         { order_units: executedUnits },
//                                         { where: { order_id: correspondingBuyOrder.order_id } }
//                                     )
//                                 }

//                                 // update order trades
//                                 const updateOrderTradeObject = {
//                                     ot_order_units: executedUnits,
//                                     ot_trade_order_units: executedUnits,
//                                 }

//                                 await updateBuyOrderTradeRelation(
//                                     updateOrderTradeObject,
//                                     correspondingBuyOrder
//                                 );

//                                 // after this modify sell order close units in database
//                                 await dd_orders.update(
//                                     { order_closed_units: -convertToUnits(executedUnits) },
//                                     { where: { order_id: orderObject.order_id } }
//                                 )
//                             } catch (error) {
//                                 console.log("error in handle handlePartialFilledOrder", error);
//                             }
//                         }
//                     }
//                 }
//                 else if (orderObject.order_type == "BUY") {
//                     const correspondingSellOrder = await dd_orders.findOne({
//                         where: {
//                             order_type: "SELL",
//                             order_status: "OPEN",
//                             order_ladder_id: orderObject.order_ladder_id,
//                             isDeletedOrders: false,
//                             previous_ladder_order_id: orderObject.previous_ladder_order_id,
//                             order_follow_up: "Buy&Sell"
//                         },
//                         raw: true
//                     });

//                     if (correspondingSellOrder) {
//                         if (Math.abs(convertToUnits(correspondingSellOrder.order_units)) == convertToUnits(ladderOrderSize)) {
//                             try {
//                                 if (correspondingSellOrder.broker_gtt_id) {
//                                     await cancelGTTRealOrder(correspondingSellOrder);
//                                 } else {
//                                     await cancelRealOrder(correspondingSellOrder);
//                                 }

//                                 const sellOrderObject = {
//                                     order_type: "SELL",
//                                     order_status: "OPEN",
//                                     order_ladder_name: correspondingSellOrder.order_ladder_name,
//                                     order_user_id: correspondingSellOrder.order_user_id,
//                                     order_position_id: correspondingSellOrder.order_position_id,
//                                     order_ladder_id: correspondingSellOrder.order_ladder_id,
//                                     order_automated: 1,
//                                     order_open_price: convertToCurrency(correspondingSellOrder.order_open_price) - ladderStepSize,
//                                     order_trading_mode: correspondingSellOrder.order_trading_mode,
//                                     order_units: -convertToUnits(executedUnits),
//                                     order_closed_units: correspondingSellOrder.order_closed_units,
//                                     order_cash_gain: 0,
//                                     order_realized_profit: 0,
//                                     order_exchange: correspondingSellOrder.order_exchange,
//                                     order_ticker_id: correspondingSellOrder.order_ticker_id,
//                                     order_stock_name: correspondingSellOrder.order_stock_name,
//                                     previous_ladder_order_id: correspondingSellOrder.previous_ladder_order_id,
//                                     cumulative_executed_orders:
//                                         correspondingSellOrder?.cumulative_executed_orders + 1 || 0,
//                                     order_settled_trade_units: 0,
//                                     order_unsettled_trade_units: 0,
//                                     order_lad_unsold_stocks_cash_gain: 0.0,
//                                 };

//                                 const createOrderList = await createRealTradingOrder(sellOrderObject);
//                                 const previousTrade = await dd_trades.findOne({
//                                     attributes: ["trade_id"],
//                                     where: {
//                                         trade_user_id: correspondingSellOrder.order_user_id,
//                                         trade_ladder_id: ladderDetails.lad_id,
//                                         trade_status: "UNSETTLED",
//                                         trade_type: "BUY",
//                                     },
//                                     raw: true,
//                                     order: [["trade_id", "DESC"]],
//                                 });

//                                 await createSellOrderTradeRelation(
//                                     createOrderList,
//                                     ladderDetails,
//                                     previousTrade.trade_id,
//                                 );

//                                 // after this modify buy order close units in database
//                                 await dd_orders.update(
//                                     { order_closed_units: convertToUnits(executedUnits) },
//                                     { where: { order_id: orderObject.order_id } }
//                                 )
//                             } catch (error) {
//                                 console.log("error in handlePartialFilledOrder", error);
//                             }
//                         } else if (Math.abs(convertToUnits(correspondingSellOrder.order_units)) < convertToUnits(ladderOrderSize)) {
//                             try {
//                                 const user = { broker: "UPSTOX", userId: correspondingSellOrder.order_user_id };
//                                 const tradingService = new TradingService(user);
//                                 correspondingSellOrder.order_units = -executedUnits;

//                                 let modifyResponse = {};
//                                 if (correspondingSellOrder.broker_gtt_id) {
//                                     modifyResponse = await tradingService.modifyGttOrder(correspondingSellOrder);
//                                 } else {
//                                     modifyResponse = await tradingService.modifyOrder(correspondingSellOrder);
//                                 }

//                                 if (modifyResponse?.status == true) {
//                                     await dd_orders.update(
//                                         { order_units: -executedUnits },
//                                         { where: { order_id: correspondingSellOrder.order_id } }
//                                     )
//                                 }

//                                 await updateSellOrderTradeRelation(
//                                     correspondingSellOrder,
//                                     ladderDetails
//                                 );

//                                 // after this modify buy order close units in database
//                                 await dd_orders.update(
//                                     { order_closed_units: convertToUnits(executedUnits) },
//                                     { where: { order_id: orderObject.order_id } }
//                                 )
//                             } catch (error) {
//                                 console.log("error in handle handlePartialFilledOrder", error);
//                             }
//                         }
//                     }
//                 }
//             }
//         }
//     } catch (error) {
//         await create_user_activity(
//             `Error occurred for user: ${userId}`,
//             userId,
//             null,
//             { error: error.message },
//             "Logging Bugs",
//             4,
//             null
//         );
//     }

// }

// const handleCancelOrderByBroker = async (orderObject) => {
//     try {
//         await dd_orders.update(
//             { order_status: "CANCELED", order_cancelled_by_broker: "YES", },
//             { where: { broker_uid: orderObject.broker_uid } }
//         )
//     } catch (error) {
//         console.log("error in handleCancelOrdersByBroker", error)
//     }

// }

// async function fetchUpstoxCircuitLimits(instrumentKey, userId) {
//     try {
//         const dd_broker_details = await dd_broker.findOne({
//             where: { reg_id: userId, broker_name: "UPSTOX" },
//             raw: true,
//         })

//         const accessToken = dd_broker_details.broker_other_details.access_token;
//         if (!accessToken) {
//             throw new BadRequestError("Access token missing in broker details.");
//         }

//         const resp = await axios.get(
//             `https://api.upstox.com/v2/market-quote/quotes?instrument_key=${instrumentKey}`,
//             { headers: { Authorization: `Bearer ${accessToken}` } }
//         )

//         const quote = resp?.data?.data?.[instrumentKey];
//         if (!quote) return null;


//         return {
//             lower: quote.lower_circuit_limit,
//             upper: quote.upper_circuit_limit,
//             lastPrice: quote.last_price
//         };
//     } catch (error) {
//         console.error("Error fetching Upstox circuit limits:", error.message);
//         return null;
//     }
// }

// const closeWebSocketConnection = (user_id) => {
//     if (userSockets[user_id]) {
//         console.log(`Closing WebSocket connection for user ${user_id}`);

//         const closeSocketTimeout = setTimeout(() => {
//             userSockets[user_id].closedByUser = true;
//             userSockets[user_id].close();
//             delete userSockets[user_id];
//         }, 5000);

//         const previousCloseSocketTimeout = userSockets[user_id].closeSocketTimeout;
//         clearInterval(previousCloseSocketTimeout);

//         userSockets[user_id].closeSocketTimeout = closeSocketTimeout;

//     }
// }

// async function handleRejectedOrder(orderObject, ladderDetails, response, user_id) {
//     try {

//         if (orderObject && orderObject.order_user_id == user_id) {
//             const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
//             const message = response.status_message_raw;

//             if (response.status == "rejected" && /circuit limit/i.test(message)) {
//                 const bands = await fetchUpstoxCircuitLimits(response.instrument_key, accessToken);
//                 if (bands) {
//                     await handleRejectedOrderDueToCircuitLimit(orderObject, response, bands)
//                 }
//             }

//             const openOrderList = await fetchUserNormalOpenOrder(orderObject.order_user_id, "REAL");
//             if (openOrderList.length == 0) {
//                 closeWebSocketConnection(orderObject.order_user_id);
//             }
//             await executeOrderForRealTrading(orderObject, isInitialBuyExecuted, "", orderObject.order_user_id, orderObject.order_trading_mode);
//         }
//     } catch (error) {
//         console.log("Error in handleRejectedOrder: ", error);
//         throw error;
//     }
// }


// const startUpstoxSocketPrice = async (user_id) => {
//     try {
//         console.log("In Upstox Web Socket Order ", user_id)
//         if (!user_id) {
//             console.log("userId not found....");
//             return;
//         }

//         const dd_broker_details = await dd_broker.findOne({
//             where: { reg_id: user_id, broker_name: "UPSTOX" },
//             raw: true
//         })

//         const accessToken = dd_broker_details.broker_other_details.access_token;
//         if (!accessToken) {
//             throw new BadRequestError("Access token missing in broker details.");
//         }


//         const user = { broker: "SHOONYA", userId: null }
//         const tradingService = new TradingService(user);
//         await tradingService.restartWebSocket2POINT0(accessToken)

//     } catch (error) {
//         console.error("Shoonya WS Error:", err);
//     }
// }


// async function handleRejectedOrderDueToCircuitLimit(orderObject, response, match) {
//     try {
//         const timestamp = currentTime();
//         const lowPrice = parseFloat(match.lower);
//         const highPrice = parseFloat(match.upper);

//         const gttOrderDetails = await dd_orders.findOne({
//             where: {
//                 order_status: "OPEN",
//                 order_original_id: orderObject.order_original_id,
//                 broker_gtt_id: { [Op.ne]: null },
//                 broker_uid: null,
//                 order_follow_up: { [Op.ne]: "Cash_holding_order" },
//                 isDeletedOrders: false
//             },
//             raw: true
//         })

//         if (!gttOrderDetails) {
//             const user = {
//                 broker: "UPSTOX",
//                 userId: orderObject.order_user_id
//             }

//             const traTradingService = new TradingService(user);

//             const stock_circuit_range = await dd_stock_price_range.findOne({
//                 attributes: ["ticker_id", "upperCircuitPrice", "lowerCircuitPrice", "deleted_stock"],
//                 where: { ticker_id: orderObject.order_ticker_id },
//                 raw: true
//             })

//             if (!response.tradingsymbol) {
//                 console.log("Error: symboltoken is missing from response.");
//                 return;
//             }

//             let tradingSymbol = response?.tradingsymbol;

//             if (tradingSymbol.includes("-")) {
//                 tradingSymbol = tradingSymbol.split("-")[0];
//             }

//             const tickerDetails = await dd_ticker_list.findOne({
//                 attributes: ["ticker_id", "ticker_exchange", "ticker", "ticker_security_code"],
//                 where: { ticker: tradingSymbol },
//                 raw: true
//             })

//             if (stock_circuit_range) {
//                 if (stock_circuit_range.deleted_stock == 1) {
//                     const priceData = await fetchUpstoxCircuitLimits(response?.instrument_key, orderObject.order_user_id)
//                     await dd_stock_price_range.update(
//                         {
//                             price: convertToCurrency(priceData.lastPrice),
//                             upperCircuitPrice: highPrice,
//                             lowerCircuitPrice: lowPrice,
//                             deleted_stock: 0,
//                             updatedAt: timestamp,
//                         },
//                         { where: { ticker_id: stock_circuit_range.ticker_id } }
//                     )
//                 }
//             } else {
//                 const priceData = await fetchUpstoxCircuitLimits(response?.instrument_key, orderObject.order_user_id)
//                 const price_range_obj = {
//                     ticker_id: tickerDetails.ticker_id,
//                     price: convertToCurrency(priceData.lastPrice),
//                     upperCircuitPrice: highPrice,
//                     lowerCircuitPrice: lowPrice,
//                     ticker_name: tickerDetails.ticker,
//                     ticker_exchange: tickerDetails.ticker_exchange,
//                     created_at: timestamp,
//                     updated_at: timestamp,
//                 }
//                 await dd_stock_price_range.create(price_range_obj);
//             }
//             const gttOrderObject = limitOrderToGtt(orderObject)
//             const gtt_order_response = await traTradingService.placeGttOrder(gttOrderObject);
//             if (gtt_order_response?.status == true) {
//                 const broker_gtt_id = gtt_order_response?.data?.id;
//                 const orderDetails = await dd_orders.findOne({ where: { broker_gtt_id: broker_gtt_id }, raw: true });
//                 const type = `Open Order`;
//                 const jsonData = {};

//                 if (gttOrderObject.order_type == "BUY") {
//                     jsonData.buy_entry = convertToCurrency(orderDetails.order_open_price);
//                     jsonData.buyQuantity = convertToUnits(gttOrderObject.order_units);
//                 } else {
//                     jsonData.sell_entry = convertToCurrency(orderDetails.order_open_price);
//                     jsonData.sellQuantity = convertToUnits(gttOrderObject.order_units);
//                 }

//                 await dd_orders_trades.update(
//                     { ot_order_id: orderDetails.order_id },
//                     { where: { ot_order_id: orderObject.order_id } }
//                 );

//                 await create_user_activity(
//                     `${orderObject.order_stock_name} (${orderObject.order_exchange}) Limit ${orderObject.order_type == "BUY" ? "Buy" : "Sell"} Order: ${orderObject.order_id} converted to GTT ${orderObject.order_type == "BUY" ? "Buy" : "Sell"} order: ${orderDetails.order_id}`,
//                     gttOrderObject.order_user_id,
//                     gttOrderObject.order_ladder_id,
//                     jsonData,
//                     type,
//                     1,
//                     null,
//                 );

//                 await startPanchPaisaSocketPrice(orderObject.order_user_id);
//                 await dd_orders.update(
//                     { order_status: "REJECTED_BY_BROKER" }, { where: { order_id: orderObject.order_id } }
//                 )
//             }

//         }
//     } catch (error) {
//         console.log("Error in handleRejectedOrder: ", error);
//         throw error;
//     }
// }

// module.exports = {
//     upstoxWebSocketOrderStatus,
//     userSockets,
//     userSocketConnecting

// }