const TradingService = require('../../../broker/tradingService');
const { InternalServerError } = require('../../errorhandler/responseHandler');
const { dd_orders } = require('../../../models/order/orderModel');
const { verifyOrderBookOfUser, cancelOrderAndOrderTradesFromDb } = require('../../brokerApis/angelOneApis/angelOneMethods');
const { fetchOrderDetailsByBrokerOrderId, userSockets, handleAngelOneErrorStatus, fetchGttOpenOrderListByTickerIds, gttToLimitOrder } = require('./brokerWebSocketMethods');
// const { orderQueue } = require('../../../checkQueue');
const { convertToCurrency } = require('../../reuse/conversion');
const { updateCountFieldsInAccountTbl } = require('../../account/accountMethods');
const { dd_stock_price_range } = require('../../../models/stock/stockPriceRangeModel');
const { dd_stock } = require('../../../models/stock/stockModel');
const { Op } = require('sequelize');
const { WebSocketV2 } = require('smartapi-javascript');
const { orderQueue } = require('../../../checkQueue');
const { FOMO_TIME_IN_MINUTES } = require('../../../helpers/constants/queueContant');
let webSocket2POINT0 = null; // to prevent multiple connections from being made while one is still establishing.
let processingWebSocket2POINT0Interval = null;

const createRealTradingOrder = async (orderObject, options = {}) => {
    try {
        let isInitialBuy = false;
        if (options.isInitialBuy && options.isInitialBuy == true) {
            isInitialBuy = options.isInitialBuy;
        }

        console.log("IN createRealTradingOrder", orderObject)

        let duplicateOrderList = [];
        let createOrderList = [];

        let isDuplicateOrder = await dd_orders.findOne({
            where: orderObject,
            raw: true,
        });

        const user = { broker: "AngelOne", userId: orderObject.order_user_id }
        const traTradingService = new TradingService(user);
        if (isDuplicateOrder != null && options.GTT_ORDER) {
            duplicateOrderList.push(orderObject);
        } else {
            console.log("Going in angelOneWebsocketOrderStatus");
            const isGreaterThan250 = orderObject.order_open_price >= 250;
            if (isGreaterThan250) {
                const orderIsBuy = orderObject.order_type == "BUY";
                const difference = orderIsBuy
                    ? (convertToCurrency(orderObject.order_open_price) % 0.05).toFixed(2)
                    : (
                        0.05 -
                        (convertToCurrency(orderObject.order_open_price) % 0.05)
                    ).toFixed(2);

                if (convertToCurrency(difference) != 0.05) {
                    if (orderIsBuy) {
                        const newPrice = (
                            convertToCurrency(orderObject.order_open_price) -
                            convertToCurrency(difference)
                        ).toFixed(2);
                        orderObject.order_open_price = newPrice;
                    } else {
                        const newPrice = (
                            convertToCurrency(orderObject.order_open_price) +
                            convertToCurrency(difference)
                        ).toFixed(2);
                        orderObject.order_open_price = newPrice;
                    }
                }
            }

            await traTradingService.webSocketOrderStatus(orderObject.order_user_id);

            const message = await verifyOrderBookOfUser(orderObject.order_user_id);

            // before creating new order clear timeOut if there is any close socket connection exist
            if (userSockets[orderObject.order_user_id]?.closeSocketTimeout) {
                const previousCloseSocketTimeout = userSockets[orderObject.order_user_id].closeSocketTimeout;
                clearTimeout(previousCloseSocketTimeout);
            }

            const response = await traTradingService.placeOrder(orderObject, options);
            // const response = await angelOnePlaceOrder(createAngelOnePlaceOrderObject(orderObject, options), orderObject);

            console.log("response from angelOnePlaceOrder", response);
            if (response.status == true) {
                orderObject.broker_order_id = response.data.orderid;
                orderObject.broker_uid = response.data.uniqueorderid;
                const placeOrderDetails = await traTradingService.getOrderDetails({ broker_uid: response.data.uniqueorderid });
                // const placeOrderDetails = await angelOneIndividualOrderStatus(orderObject.order_user_id, response.data.uniqueorderid);
                console.log("placeOrderDetails", placeOrderDetails);

                if (placeOrderDetails.status == "open" || placeOrderDetails.status == "complete") {
                    const orderDetails = await fetchOrderDetailsByBrokerOrderId(response.data.orderid);
                    orderObject.order_id = orderDetails.order_id;
                    createOrderList.push(orderDetails);

                } else if (placeOrderDetails.status == "rejected") {
                    const orderDetails = await fetchOrderDetailsByBrokerOrderId(response.data.orderid);
                    orderObject.order_id = orderDetails.order_id;
                    // If reason is ckt limit
                    if (placeOrderDetails.text.includes("circuit limit")) {
                        createOrderList.push(orderDetails);
                    } else {
                        await dd_orders.update({ order_status: "REJECTED_BY_BROKER" }, { where: { order_id: orderDetails.order_id } });
                        throw new InternalServerError("Order rejected by AngelOne", 422, placeOrderDetails.text);
                    }
                }
            } else {
                console.log("Error in createRealTradingOrder_____", response);
                await handleAngelOneErrorStatus(response);
                // throw new InternalServerError(response.message, response.errorcode);
            }

            if (isInitialBuy == true) {
                console.log("Adding order to queue for processing...");
                // await orderQueue.add(orderObject, { delay: 120000 });
                // await orderQueue.add(orderObject, {
                //     delay: 1000 * 60 * FOMO_TIME_IN_MINUTES, // 5 min
                //     removeOnComplete: true,
                // }); // 5 min delay
            }

            await updateCountFieldsInAccountTbl(
                orderObject.order_user_id,
                orderObject.order_trading_mode
            );

            return {
                status: true,
                duplicateOrderList: duplicateOrderList,
                createOrderList: createOrderList,
            };
        }
    } catch (error) {
        console.log("Error in createRealTradingOrder: ", error);
        throw error;
        // return { status: false, message: "Error", error: error };
    }
};

const startAngelOneSmartAPIWebsocketStreaming2POINT0 = async (jwtToken, feedToken, bseSecurityCodeList, nseSecurityCodeList) => {
    try {
        webSocket2POINT0 = new WebSocketV2({
            jwttoken: jwtToken,
            apikey: "71VZuEnv",
            clientcode: "S60810286",
            // clientcode: "S608p0286",
            feedtype: feedToken,
        });

        const priceUpdateBuffer = new Map();
        let isProcessing = false;

        webSocket2POINT0
            .connect()
            .then(() => {
                // 4a. Subscribe to market data
                const bse_json_req = {
                    correlationID: "bse_correlation_id",
                    action: 1,
                    mode: 3,
                    exchangeType: 3,
                    tokens: bseSecurityCodeList,
                };
                webSocket2POINT0.fetchData(bse_json_req);

                const nse_json_req = {
                    correlationID: "nse_correlation_id",
                    action: 1,
                    mode: 3,
                    exchangeType: 1,
                    tokens: nseSecurityCodeList,
                };

                webSocket2POINT0.fetchData(nse_json_req);

                // 4b. Set up processing interval
                processingWebSocket2POINT0Interval = setInterval(async () => {
                    if (isProcessing || priceUpdateBuffer.size === 0) return;

                    isProcessing = true;
                    const updates = Array.from(priceUpdateBuffer.values());
                    priceUpdateBuffer.clear();

                    try {
                        // Process database updates
                        const updatedCircuitLimitTickerIdList = [];
                        for (const update of updates) {
                            const stockDetails = await dd_stock.findOne(
                                {
                                    attributes: ["ticker_id", "stock_security_code"],
                                    where: { stock_security_code: update.tokenInt },
                                    raw: true
                                },
                            );

                            if (stockDetails) {
                                const existingStockRange = await dd_stock_price_range.findOne({
                                    attributes: ["upperCircuitPrice", "lowerCircuitPrice", "ticker_id"],
                                    where: { ticker_id: stockDetails.ticker_id, deleted_stock: 0 },
                                    raw: true,
                                });

                                // console.log("existingStockRange", existingStockRange);
                                // console.log("update", update);
                                // return;

                                if (
                                    existingStockRange &&
                                    (convertToCurrency(existingStockRange.upperCircuitPrice) !== convertToCurrency(update.upperCircuit) ||
                                        convertToCurrency(existingStockRange.lowerCircuitPrice) !== convertToCurrency(update.lowerCircuit))
                                ) {
                                    const [rowsUpdated] = await dd_stock_price_range.update({
                                        price: update.lastTradedPrice,
                                        upperCircuitPrice: update.upperCircuit,
                                        lowerCircuitPrice: update.lowerCircuit,
                                        updated_at: new Date(),
                                    }, { where: { ticker_id: existingStockRange.ticker_id, deleted_stock: 0 } });

                                    console.log("rowsUpdated___________", rowsUpdated);

                                    if (rowsUpdated > 0) {
                                        updatedCircuitLimitTickerIdList.push(existingStockRange.ticker_id);
                                    }
                                }
                            }
                            // await tickerQueue.add(updatedCircuitLimitTickerIdList, { delay: 1000 });
                            if (updatedCircuitLimitTickerIdList.length > 0) {
                                await checkToConvertGttOrderToLimitOrder(updatedCircuitLimitTickerIdList);
                                updatedCircuitLimitTickerIdList.length = 0;
                            }
                        }

                    } catch (error) {
                        console.error("Batch processing error:", error);
                    } finally {
                        isProcessing = false;
                    }
                }, 1000); // 10-second interval

                // 4c. Handle incoming ticks
                webSocket2POINT0.on("tick", (data) => {
                    if (data === "pong") return;
                    try {
                        const tokenInt = parseInt(data.token.replace(/"/g, ""), 10);
                        const lastTradedPrice =
                            convertToCurrency(data.last_traded_price) / 100;
                        const upperCircuit =
                            convertToCurrency(data.upper_circuit) / 100;
                        const lowerCircuit =
                            convertToCurrency(data.lower_circuit) / 100;

                        // Update buffer with latest price
                        priceUpdateBuffer.set(tokenInt, {
                            tickerId: data.token,
                            tokenInt,
                            lastTradedPrice,
                            upperCircuit,
                            lowerCircuit,
                            logEntry: {
                                timestamp: new Date().toISOString(),
                                subscription_mode: data.subscription_mode,
                                exchange_type: data.exchange_type,
                                token: tokenInt,
                                sequence_number: data.sequence_number,
                                exchange_timestamp: data.exchange_timestamp,
                                last_traded_price: lastTradedPrice,
                            },
                        });

                        // Safety check for buffer size
                        if (priceUpdateBuffer.size > 1000) {
                            console.warn(
                                "Buffer size exceeded 1000 entries - processing early"
                            );
                            processingWebSocket2POINT0Interval.refresh(); // Trigger immediate processing
                        }
                    } catch (error) {
                        console.error("Tick processing error:", error);
                    }
                });

                // 4d. Handle WebSocket closure
                webSocket2POINT0.on("close", () => {
                    clearInterval(processingWebSocket2POINT0Interval);
                    priceUpdateBuffer.clear();
                    console.log("WebSocket connection closed");
                });
            })
            .catch((err) => {
                console.error("WebSocket connection failed:", err);
            });
    } catch (error) {
        console.log("error in startAngelOneSmartAPIWebsocketStreaming2POINT0", error);
        throw error;
    }

};

async function restartWebSocket2POINT0(jwtToken, feedToken) {
    try {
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
            where: { deleted_stock: 0 },
            raw: true,
        });

        const tickerIds = tickerList.map(t => t.ticker_id);

        if (tickerList.length > 0) {
            const stockDetails = await dd_stock.findAll({
                attributes: [
                    "ticker_name",
                    "ticker_id",
                    "stock_security_code",
                    "stock_isin_no",
                    "ticker_exchange",
                    "ticker_price",
                ],
                where: { ticker_id: { [Op.in]: tickerIds } },
                group: ["stock_security_code"],
                raw: true,
            });

            const bseSecurityCodeList = stockDetails
                .filter((t) => t.ticker_exchange === "BSE")
                .map((t) => t.stock_security_code);

            const nseSecurityCodeList = stockDetails
                .filter((t) => t.ticker_exchange === "NSE")
                .map((t) => t.stock_security_code);

            await startAngelOneSmartAPIWebsocketStreaming2POINT0(jwtToken, feedToken, bseSecurityCodeList, nseSecurityCodeList);
        }
    } catch (error) {
        console.log("error in restartWebSocket2POINT0", error);
        throw error;
    }
}

const checkToConvertGttOrderToLimitOrder = async (tickerIds) => {
    try {
        // fetching gtt orders using tickerIds whose circuit limit changed
        const gttOpenOrderList = await fetchGttOpenOrderListByTickerIds(tickerIds);
        const circuit_limit_map = new Map();

        // fetching circuit limit using tickerIds from dd_stock_price_range
        const circuit_limit_details = await dd_stock_price_range.findAll({
            attributes: ["ticker_id", "upperCircuitPrice", "lowerCircuitPrice"],
            where: {
                ticker_id: tickerIds,
                deleted_stock: 0
            },
            raw: true,
        });

        // storing this circuit limit in map for fetching circuit limit using tickerId, in more efficient way
        circuit_limit_details.forEach((ckt_limit) => {
            circuit_limit_map.set(ckt_limit.ticker_id, {
                upper_circuit: ckt_limit.upperCircuitPrice,
                lower_circuit: ckt_limit.lowerCircuitPrice
            })
        })

        const cancellable_order_id = new Map();

        // filter those order whose open order price comes under circuit limit
        const filteredGttOpenOrderList = gttOpenOrderList.filter((orderObject) => {
            const circuit_limit = circuit_limit_map.get(orderObject.order_ticker_id)
            if (!circuit_limit) return false;
            if (
                orderObject.order_open_price >= circuit_limit.lower_circuit &&
                orderObject.order_open_price <= circuit_limit.upper_circuit
            ) {
                // storing order_id in map for cancelling order if the gtt order successfully converted into limit order
                cancellable_order_id.set(orderObject.order_original_id, orderObject.order_id);
                return true;
            }
            return false;
        })
        // convert gtt order to limit order
        const openOrderList = filteredGttOpenOrderList.map(orderObject => gttToLimitOrder(orderObject));

        let convertedGttOrderTickerIds = new Set();
        for (const orderObject of openOrderList) {
            try {
                // fetch if order is executed then cancel gtt order
                const orderDetails = await createRealTradingOrder(orderObject, { GTT_ORDER: false });
                if (orderDetails?.createOrderList?.length > 0 && orderDetails?.createOrderList[0].order_id) {
                    // cancellable_order_id.get(order_original_id);

                    const originalOrderId = orderDetails?.createOrderList[0].order_original_id;
                    const orderToCancelId = cancellable_order_id.get(originalOrderId);

                    if (orderToCancelId) {
                        const orderToCancel = await dd_orders.findOne({
                            attributes: ["order_id", "order_ticker_id", "order_stock_name", "order_exchange", "broker_gtt_id", "order_user_id"],
                            where: { order_id: orderToCancelId },
                            raw: true,
                        })
                        if (orderToCancel) {
                            convertedGttOrderTickerIds.add(orderToCancel.order_ticker_id);
                            const user = { broker: "AngelOne", userId: orderToCancel.order_user_id }
                            const traTradingService = new TradingService(user);
                            const cancelGttOrderResponse = await traTradingService.cancelGttOrder(orderToCancel);
                            if (cancelGttOrderResponse.status == true) {
                                await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
                            }
                        }
                    }
                }
            } catch (error) {
                console.log("error in converting gtt order to limit order", error);
            }
        }

        if (convertedGttOrderTickerIds.size > 0) {
            const gttOpenOrderList = await fetchGttOpenOrderListByTickerIds([...convertedGttOrderTickerIds]);
            if (gttOpenOrderList.length > 0) {
                // gtt order exist with ticker id do don't remove it
                const existingGttOrderTickerIds = new Set(gttOpenOrderList.map(order => order.order_ticker_id));
                convertedGttOrderTickerIds = new Set([...convertedGttOrderTickerIds].filter(id => !existingGttOrderTickerIds.has(id)));
            }

            // after removing exist gtt order ticker list now delete stock from dd_stock_price_range
            if (convertedGttOrderTickerIds.size > 0) {
                await dd_stock_price_range.update(
                    { deleted_stock: 1 },
                    { where: { ticker_id: { [Op.in]: [...convertedGttOrderTickerIds] } } }
                )
            }
        }

    } catch (error) {
        console.error("error in checkToConvertGttOrderToLimitOrder", error);
        throw error;
    }
}

module.exports = {
    createRealTradingOrder,
    restartWebSocket2POINT0,
    checkToConvertGttOrderToLimitOrder
}