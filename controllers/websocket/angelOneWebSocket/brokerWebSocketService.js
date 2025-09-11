
const { InternalServerError } = require('../../errorhandler/responseHandler');
const { dd_orders } = require('../../../models/order/orderModel');
const { fetchOrderDetailsByBrokerOrderId, userSockets, handleAngelOneErrorStatus, fetchGttOpenOrderListByTickerIds, gttToLimitOrder } = require('./brokerWebSocketMethods');
const { convertToCurrency, convertToUnits } = require('../../reuse/conversion');
const { updateCountFieldsInAccountTbl } = require('../../account/accountMethods');
const { dd_stock_price_range } = require('../../../models/stock/stockPriceRangeModel');
const { dd_stock } = require('../../../models/stock/stockModel');
const { Op } = require('sequelize');
const { WebSocketV2 } = require('smartapi-javascript');

const { FOMO_TIME_IN_MINUTES } = require('../../../helpers/constants/queueContant');
const { dd_ladders_implementation } = require('../../../models/ladder/ladderModels');
const { checkWithPriceForReduceOrder } = require('../../order/reduceOrderExtremeFluctuation');
const { dd_orders_trades } = require('../../../models/ordersTrades/ordersTradesModel');
const { create_user_activity } = require('../../activity/activityMethods');
const { fetchOrderDetailsbyUniqueID } = require('../panchPaisaWebSocket/brokerWebSocketMethod');
const { waitFor5PaisaRejectionReason } = require('../panchPaisaWebSocket/brokerWebSocketController');
// const  DatabaseInterfaceVersion2  = require('../../../broker/brokerInterfaceVersion2');
const TradingService = require('../../../broker/tradingService');


let webSocket2POINT0 = null; // to prevent multiple connections from being made while one is still establishing.
let processingWebSocket2POINT0Interval = null;

function adjustOrderPrice(orderObject) {
  try {
    const orderPrice = convertToCurrency(orderObject.order_open_price);
    const orderIsBuy = orderObject.order_type === "BUY";
    let tickSize = 0;

    if (orderObject.order_exchange === "NSE") {
      if (orderPrice < 250) tickSize = 0.01;
      else if (orderPrice < 1000) tickSize = 0.05;
      else if (orderPrice < 5000) tickSize = 0.10;
      else if (orderPrice < 10000) tickSize = 0.50;
      else if (orderPrice < 20000) tickSize = 1.00;
      else tickSize = 5.00;
    } else if (orderObject.order_exchange === "BSE") {
      tickSize = orderPrice < 100 ? 0.01 : 0.05;
    }

    if (tickSize > 0) {
      let remainder = (orderPrice % tickSize).toFixed(2);
      remainder = convertToCurrency(remainder);

      if (orderIsBuy && remainder != tickSize) {
        orderObject.order_open_price = (orderPrice - remainder).toFixed(2);
      } else if (!orderIsBuy && remainder != 0) {
        orderObject.order_open_price = (orderPrice + (tickSize - remainder)).toFixed(2);
      }
    }

    return orderObject;
  } catch (error) {
    throw error
  }
}


const createRealTradingOrder = async (orderObject, options = {}) => {
    const { orderQueue } = require('../../../checkQueue');
    const { verifyOrderBookOfUser } = require('../../brokerApis/angelOneApis/angelOneMethods')
     const TradingService = require('../../../broker/tradingService');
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

        const user = { broker: "Zerodha", userId: orderObject.order_user_id }
        const traTradingService = new TradingService(user);
        if (isDuplicateOrder != null && options.GTT_ORDER) {
            duplicateOrderList.push(orderObject);
        } else {
            console.log("Going in angelOneWebsocketOrderStatus");
            this.adjustOrderPrice(orderObject);
           

            // await traTradingService.webSocketOrderStatus(orderObject.order_user_id);

            // const message = await verifyOrderBookOfUser(orderObject.order_user_id);

            // before creating new order clear timeOut if there is any close socket connection exist
            if (userSockets[orderObject.order_user_id]?.closeSocketTimeout) {
                const previousCloseSocketTimeout = userSockets[orderObject.order_user_id].closeSocketTimeout;
                clearTimeout(previousCloseSocketTimeout);
            }

            const response = await this.placeOrder(orderObject, options);
            // const response = await angelOnePlaceOrder(createAngelOnePlaceOrderObject(orderObject, options), orderObject);

            console.log("response from angelOnePlaceOrder", response);
            if (response.status == true) {
                orderObject.broker_order_id = response.data.orderid;
                orderObject.broker_uid = response.data.uniqueorderid;
                // const placeOrderDetails = await traTradingService.getOrderDetails({ broker_uid: response.data.uniqueorderid });
                  const placeOrderDetails = await this.getOrderDetails(orderObject);
                // const placeOrderDetails = await angelOneIndividualOrderStatus(orderObject.order_user_id, response.data.uniqueorderid);
                console.log("placeOrderDetails", placeOrderDetails);

                
                if (placeOrderDetails.status == "open" || placeOrderDetails.status == "complete") {
                    if(user.broker == "5PAISA"){
                        console.log("1599999")
                      const DbInterface = new TradingService();
                        const orderDetails = await DbInterface.fetchOrderDetailsbyUniqueID(String(response.data.uniqueorderid))
                        console.log("orderDetail161", orderDetails)
                        orderObject.order_id = orderDetails.order_id;
                         createOrderList.push(orderDetails);
                    }else{
                        console.log("response.data.orderid1118",response.data.orderid)
                        const DbInterface = new TradingService();
                    const orderDetails = await DbInterface.fetchOrderDetailsByBrokerOrderId(String(response.data.orderid));
                    console.log("orderDetails",orderDetails)
                    orderObject.order_id = orderDetails.order_id;
                    createOrderList.push(orderDetails);
                    }

                } else if (placeOrderDetails.status == "rejected") {
                    if(user.broker == "5PAISA"){
                        const reason = await waitFor5PaisaRejectionReason(orderObject.order_user_id, response.data.uniqueorderid);
                        console.log("reason118", reason);
                         const DbInterface = new TradingService();
                        const orderDetails = await DbInterface.fetchOrderDetailsbyUniqueID(response.data.uniqueorderid)
                        console.log("orderDetail172", orderDetails)
                        orderObject.order_id = orderDetails.order_id;

                        if(reason.includes("circuit limit")){
                            console.log("1788888")
                            createOrderList.push(orderDetails);
                        }else{
                            await dd_orders.update({ order_status:"REJECTED_BY_BROKER"}, {where:{order_id:orderDetails.order_id}});
                            throw new InternalServerError("Order rejected by 5Paisa", 422, reason);
                        }

                    }else{
                         const DbInterface = new TradingService();
                    const orderDetails = await DbInterface.fetchOrderDetailsByBrokerOrderId(response.data.orderid);
                    orderObject.order_id = orderDetails.order_id;
                    // If reason is ckt limit
                    
                         console.log("placeOrderDetails",placeOrderDetails )
                    if (placeOrderDetails.text.includes("circuit limit")) {
                        console.log("18333")
                        createOrderList.push(orderDetails);
                    } else {
                        await dd_orders.update({ order_status: "REJECTED_BY_BROKER" }, { where: { order_id: orderDetails.order_id } });
                        throw new InternalServerError("Order rejected by AngelOne", 422, placeOrderDetails.text);
                    }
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
                await orderQueue.add(orderObject, {
                    delay: 1000 * 60 * FOMO_TIME_IN_MINUTES, // 5 min
                    removeOnComplete: true,
                }); // 5 min delay
            }
             const DbInterface = new TradingService();
            await DbInterface.updateCountFieldsInAccountTbl(
                orderObject.order_user_id,
                orderObject.order_trading_mode
            );
            console.log("createOrderList: createOrderList",   createOrderList)

            return {
                status: true,
                duplicateOrderList: duplicateOrderList,
                createOrderList: createOrderList,
            };
        }
    } catch (error) {
        console.log("Error in createRealTradingOrder 217: ", error);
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
                                await dd_orders_trades.update(
                                    { ot_order_id: orderDetails?.createOrderList.order_id },
                                    { where: { ot_order_id: orderToCancel.order_id, ot_order_status: "OPEN" } }
                                );

                                await dd_orders.update(
                                    { order_status: "CANCELED" },
                                    { where: { order_id: orderToCancel.order_id, order_status: "OPEN" } }
                                );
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

const reduceOrderExtremeOrderNotExecuted = async (orderObject) => {
    try {
        const orderDetails = await dd_orders.findByPk(orderObject.order_id, { raw: true });
        const ladderDetails = await dd_ladders_implementation.findByPk(orderDetails.order_ladder_id, { raw: true });

        const orderSize = convertToUnits(ladderDetails.lad_default_buy_sell_quantity);
        const ladderQuantity = convertToUnits(ladderDetails.ladderQuantity);
        const stepSize = convertToCurrency(ladderDetails.lad_step_size);
        const orderUnits = Math.abs(convertToUnits(orderDetails.order_units));
        const orderType = orderDetails.order_type;

        if (orderUnits == orderSize) {
            return;
        }

        if (orderDetails.broker_gtt_id && !orderDetails.broker_uid) {
            return;
        }

        let price = null;
        const user = { broker: "AngelOne", userId: orderDetails.order_user_id }
        const tradingService = new TradingService(user);
        const ltp_data = await tradingService.getLatestPrice(orderDetails.order_ticker_id);
        price = ltp_data.ltp;

        if (!price) {
            return;
        }

        if (orderType == "BUY") {
            // check price greater than ltp and less than last traded price
            if (convertToCurrency(price) < convertToCurrency(ladderDetails.lad_last_trade_order_price)
                && convertToCurrency(price) > convertToCurrency(orderDetails.order_open_price)) {

                const sellOrderDetails = await dd_orders.findOne({
                    where: {
                        order_ladder_id: orderDetails.order_ladder_id,
                        previous_ladder_order_id: orderDetails.previous_ladder_order_id,
                        order_status: "OPEN",
                        order_type: "SELL",
                        isDeletedOrders: false,
                    },
                    raw: true
                });
                const placeOrderDetails = await tradingService.getOrderDetails({ broker_uid: orderDetails.broker_uid });
                // const placeOrderDetails = await angelOneIndividualOrderStatus(orderObject.order_user_id, response.data.uniqueorderid);
                console.log("placeOrderDetails", placeOrderDetails);

                if (placeOrderDetails.status == "complete") {
                    return;
                }
                else if (placeOrderDetails.status == "open") {
                    const orderDetails = await fetchOrderDetailsByBrokerOrderId(orderDetails.broker_order_id);
                    try {
                        await cancelRealOrder(orderDetails);
                    } catch (error) {
                        console.log("Error in cancelling order", error);
                        return;
                    }

                    const newOrders = await checkWithPriceForReduceOrder(
                        convertToCurrency(price),
                        convertToUnits(ladderQuantity),
                        convertToCurrency(orderDetails.order_price),
                        convertToCurrency(sellOrderDetails.order_price),
                        convertToUnits(orderDetails.order_units),
                        convertToUnits(sellOrderDetails.order_units),
                        stepSize,
                        orderSize
                    );

                    const buyOrderObject = {
                        order_type: "BUY",
                        order_status: "OPEN",
                        order_ladder_name: orderDetails.order_ladder_name,
                        order_user_id: orderDetails.order_user_id,
                        order_position_id: orderDetails.order_position_id,
                        order_ladder_id: orderDetails.order_ladder_id,
                        order_automated: 1,
                        order_open_price: convertToCurrency(newOrders.lctBuyPrice),
                        order_trading_mode: orderDetails.order_trading_mode,
                        order_units: convertToCurrency(newOrders.lctBuyQuantity),
                        order_closed_units: 0,
                        order_cash_gain: 0,
                        order_realized_profit: 0,
                        order_exchange: orderDetails.order_exchange,
                        order_ticker_id: orderDetails.order_ticker_id,
                        order_stock_name: orderDetails.order_stock_name,
                        previous_ladder_order_id: orderDetails.previous_ladder_order_id,
                        cumulative_executed_orders:
                            orderDetails.cumulative_executed_orders,
                        order_settled_trade_units: orderDetails.order_settled_trade_units,
                        order_unsettled_trade_units: orderDetails.order_unsettled_trade_units,
                        order_lad_unsold_stocks_cash_gain: orderDetails.order_unsettled_trade_units,
                    };

                    await createRealTradingOrder(buyOrderObject);

                }
            }

        }


        else if (orderType == "SELL") { // orderType == "SELL"
            // check price greater than ltp and less than last traded price
            if (convertToCurrency(price) > convertToCurrency(ladderDetails.lad_last_trade_order_price)
                && convertToCurrency(price) < convertToCurrency(orderDetails.order_open_price)) {

                const buyOrderDetails = await dd_orders.findOne({
                    where: {
                        order_ladder_id: orderDetails.order_ladder_id,
                        previous_ladder_order_id: orderDetails.previous_ladder_order_id,
                        order_status: "OPEN",
                        order_type: "BUY",
                        isDeletedOrders: false,
                    },
                    raw: true
                });
                const placeOrderDetails = await tradingService.getOrderDetails({ broker_uid: orderDetails.broker_uid });
                // const placeOrderDetails = await angelOneIndividualOrderStatus(orderObject.order_user_id, response.data.uniqueorderid);
                console.log("placeOrderDetails", placeOrderDetails);

                if (placeOrderDetails.status == "complete") {
                    return;
                }
                else if (placeOrderDetails.status == "open") {
                    const orderDetails = await fetchOrderDetailsByBrokerOrderId(orderDetails.broker_order_id);
                    try {
                        await cancelRealOrder(orderDetails);
                    } catch (error) {
                        return;
                    }

                    const newOrders = await checkWithPriceForReduceOrder(
                        convertToCurrency(price),
                        convertToUnits(ladderQuantity),
                        convertToCurrency(orderDetails.order_price),
                        convertToCurrency(buyOrderDetails.order_price),
                        Math.abs(convertToUnits(orderDetails.order_units)),
                        convertToUnits(buyOrderDetails.order_units),
                        stepSize,
                        orderSize
                    );

                    const sellOrderObject = {
                        order_type: "BUY",
                        order_status: "OPEN",
                        order_ladder_name: orderDetails.order_ladder_name,
                        order_user_id: orderDetails.order_user_id,
                        order_position_id: orderDetails.order_position_id,
                        order_ladder_id: orderDetails.order_ladder_id,
                        order_automated: 1,
                        order_open_price: convertToCurrency(newOrders.lctSellPrice),
                        order_trading_mode: orderDetails.order_trading_mode,
                        order_units: -convertToCurrency(newOrders.lctSellQuantity),
                        order_closed_units: 0,
                        order_cash_gain: 0,
                        order_realized_profit: 0,
                        order_exchange: orderDetails.order_exchange,
                        order_ticker_id: orderDetails.order_ticker_id,
                        order_stock_name: orderDetails.order_stock_name,
                        previous_ladder_order_id: orderDetails.previous_ladder_order_id,
                        cumulative_executed_orders:
                            orderDetails.cumulative_executed_orders,
                        order_settled_trade_units: orderDetails.order_settled_trade_units,
                        order_unsettled_trade_units: orderDetails.order_unsettled_trade_units,
                        order_lad_unsold_stocks_cash_gain: orderDetails.order_unsettled_trade_units,
                    };

                    await createRealTradingOrder(sellOrderObject);
                }
            }
        }
    } catch (error) {
        await create_user_activity(
            "Error occurred in reduceOrderExtremeOrderNotExecuted",
            userId,
            null,
            { error: error.message },
            "Logging Bugs",
            4,
            null,
        );
        // throw error;
    }


}

const cancelRealOrder = async (orderToCancel) => {
    const { cancelOrderAndOrderTradesFromDb } = require("../../brokerApis/angelOneApis/angelOneMethods")
    try {
        if (orderToCancel && orderToCancel.broker_uid) {
            const user = {
                broker: "AngelOne",
                userId: orderToCancel.order_user_id,
            };
            const traTradingService = new TradingService(user);
            const orderStatusResponse = await traTradingService.broker.getOrderDetails(
                orderToCancel
            );

            console.log("orderStatusResponse", orderStatusResponse);

            if (orderStatusResponse.status == "rejected") {
                await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
            } else {
                const brokerOrderId = orderStatusResponse.orderid;
                if (brokerOrderId == orderToCancel.broker_order_id) {
                    const cancelOrderResponse = await traTradingService.broker.cancelOrder(
                        orderToCancel
                    );
                    if (cancelOrderResponse.status == true) {
                        await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
                    }
                } else {
                    orderToCancel.broker_order_id = brokerOrderId;
                    const cancelOrderResponse = await traTradingService.broker.cancelOrder(
                        orderToCancel
                    );
                    console.log(cancelOrderResponse, "cancelOrderResponse8142")
                    if (cancelOrderResponse.status == true) {
                        await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
                    }
                }
            }
        } else {
            if (orderToCancel.order_id) {
                await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
                console.log("Order does not exist to cancel.");
            }
        }
    } catch (error) {
        console.error("Here is the error from the cancelRealOrder in brokerWebSocketService: ", error);
    }
};
// const DbInterface = new TradingService();
// await DbInterface.fetchOrderDetailsByBrokerOrderId("1963510209242734592")
module.exports = {
    createRealTradingOrder,
    restartWebSocket2POINT0,
    checkToConvertGttOrderToLimitOrder,
    reduceOrderExtremeOrderNotExecuted
}