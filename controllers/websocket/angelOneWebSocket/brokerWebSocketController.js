const { WebSocket } = require("ws");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { TOTP } = require("totp-generator");
const { BadRequestError } = require("../../errorhandler/responseHandler");
const { dd_orders, dd_premarket_orders } = require("../../../models/order/orderModel");
const { updateOrderStatusParameters, updateNumberOfTradesCountOfLadder, updateOrderPerformanceParameters, updateLadderRecentOrderAndPrevNextParameters, updateCumulativeExtraCashGenerated, handleLimitOrders, fetchAllOpenOrderOfByLadId, handleExecutionOfReduceTradeOrder, handleExecutionOfReplicateTradeOrder, executePartialNoFollowUpOrderForRealTrading, executeClosePositionSellOrderForRealTrading, executeDeleteLadderSellOrderForRealTrading, cancelRealOrder, cancelGTTRealOrder, createBuyOrderTradeRelation, updateBuyOrderTradeRelation, createSellOrderTradeRelation, updateSellOrderTradeRelation, handleExecutionOfModifyTargetOrder, updateBrokerageAndTaxesInOrder,
    // cancelPartialExecutedOrderForRealTrading
} = require("../../order/orderMethods");
const { dd_ladders_implementation } = require("../../../models/ladder/ladderModels");
const { createAngelOnePlaceOrderObject, angelOnePlaceOrder, verifyOrderBookOfUser, angelOneOrderBookMethod, getAngelOneLTPData } = require("../../brokerApis/angelOneApis/angelOneMethods");
const { realTradingBroker } = require("../../broker/brokerMethods");
const { scheduleCronJob } = require("../../cronScheduler/cronMethods");
const { convertToCurrency, convertToUnits } = require("../../reuse/conversion");
const { create_user_activity } = require("../../activity/activityMethods");
const { calculateCashGain, calculateCashNeededForPreviousOrder, calculateRealizedProfitAndUnsoldStocksCashGain, calculateNewExtraCashGenerated, calculateFutureStockToBuyAndUpdate, calculateNewCashNeededForCurrentOrder, generateThreadId } = require("../../calculations/calculations");
const { updateOrdersTradeStatusParameters, updateOrderTradesParameters } = require("../../orderTrade/orderUpdateMethods");
const { updateOrdersTradePerformanceParameters, updateOrdersTradeRelationParameters, createOrderTrades } = require("../../orderTrade/orderTradeMethods");
const { createTrade, updateTradeRelationParameters, findPreviousTradeId } = require("../../trade/tradeMethods");
const { updateLadderStatusParameters, updateLadderRelationParameters, updateLadderPerformanceParameters, updateLadderCalculatedParameters } = require("../../ladder/ladderUpdateMethods");
const { createOrUpdatePosition } = require("../../position/positionMethods");
const { updateOrderRelationParameters } = require("../../order/orderUpdateMethods");
const { updateAccountPerformanceParameters, updateAccountCalculatedValuesParameters, updateAccountUnallocatedAndLadderCashAllocated } = require("../../account/accountUpdateMethods");
const { fetchDefaultBuySellQtyOfLadder, fetchLadderStepSize } = require("../../reuse/reuseable2Methods");
const { checkWithPrice } = require("../../order/orderGenerationMethods");
const { handleLimitOrdersValidations } = require("../../order/orderValidationMethods");
const { dd_positions } = require("../../../models/position/positionModels");
const { Op } = require("sequelize");
const { fetchLadderQuantity } = require("../../reuse/reusableMethods");
const { dd_trades } = require("../../../models/trade/tradeModels");
const { SmartAPI } = require("smartapi-javascript");

const { fetchAllPreviousOrderCancelledByBroker, fetchOrderDetailsByBrokerOrderId, fetchLadderDetails, processOrders, handleAngelOneWebSocketOrderStatusError, fetchUserNormalOpenOrder, getUserIdsWithOpenOrders, limitOrderToGtt, userSockets, userSocketConnecting, reconnectTimers, reconnectBackoff, HEARTBEAT_INTERVAL } = require("./brokerWebSocketMethods");
const { executeOrderForFomoBuySellOrderRealTrading } = require("../../order/fomoOrderMethods");
const { dd_stock } = require("../../../models/stock/stockModel");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { dd_stock_price_range } = require("../../../models/stock/stockPriceRangeModel");
const { currentTime } = require("../../../helpers/moment");
const { createRealTradingOrder, reduceOrderExtremeOrderNotExecuted } = require("./brokerWebSocketService");
const TradingService = require("../../../broker/tradingService");
const { dd_fcm_token } = require("../../../models/firebase/ddFCMTokenModel");
const { sendPushNotification } = require("../../../services/pushNotificationService");
const fs = require("fs");
const path = require("path");
const { dd_orders_trades } = require("../../../models/ordersTrades/ordersTradesModel");
const { getLatestStockPrice } = require("../../stock/stockMethods");
const moment = require("moment");
const { dd_user_account_details } = require("../../../models/userAcount/userAccountModel");
const { dd_cron_logger } = require("../../../models/cronLogger/cronLogger");
const { Stm } = require("../../../util/strategies/Stm");
const { isOrderProcessStateAlreadyExistInRedis, addOrderProcessState, removeOrderProcessState } = require("../../../services/redis/redis");

const WEBSOCKET_ORDER_STATUS_URL = "wss://tns.angelone.in/smart-order-update";

const angelOneWebsocketOrderStatus = async (user_id) => {
    try {
        console.log("In angelOneWebsocketOrderStatus");
        if (!user_id) {
            console.log("userId not found.......");
            return;
        }

        const existingSocket = userSockets[user_id];
        if(existingSocket){
            if (existingSocket.readyState === WebSocket.OPEN ||
                existingSocket.readyState === WebSocket.CONNECTING) {
                console.log("Connection already exists or is being established for user:", user_id);
                return;
            }

            if (existingSocket.readyState === WebSocket.CLOSING ||
                existingSocket.readyState === WebSocket.CLOSED) {
                delete userSockets[user_id];
            }
        }

        if (userSocketConnecting[user_id]) { // Prevent race-condition double calls
            console.log("WebSocket is already in the process of connecting for user:", user_id);
            return;
        }

        userSocketConnecting[user_id] = true;

        const dd_broker_details = await dd_broker.findOne({
            where: { reg_id: user_id, broker_name: "AngelOne" },
            raw: true,
        });

        if (!dd_broker_details || !dd_broker_details.broker_other_details.jwtToken) {
            delete userSocketConnecting[user_id];
            throw new BadRequestError("Authorization token not found.");
        }

        const token = dd_broker_details.broker_other_details.jwtToken;
        const ws = new WebSocket(WEBSOCKET_ORDER_STATUS_URL, {
            headers: { Authorization: `Bearer ${token}`, },
        });

        userSockets[user_id] = ws;
        ws.clientId = user_id;
        ws.isAlive = true; // heartbeat flag

        const heartbeat = () => {
            if (!ws || ws.readyState !== WebSocket.OPEN) return;

            if (!ws.isAlive) {
                // Didn't receive pong from last ping → terminate and reconnect
                console.warn(`No pong from user ${user_id}. Terminating socket.`);
                ws.terminatedByHeartbeat = true;
                ws.terminate(); // will trigger 'close' → scheduleReconnect
                return;
            }

            ws.isAlive = false; // will be set true on pong
            ws.ping(); // send ping
        };

        ws.__heartbeatInterval = setInterval(heartbeat, HEARTBEAT_INTERVAL);

        ws.on('pong', () => {
            ws.isAlive = true; // pong received → socket alive
        });

        
        ws.on("open", async () => {
            console.log("Connected to the WebSocket server.");
            delete userSocketConnecting[user_id];
            try {
                const threadId = generateThreadId();
                await create_user_activity(
                    `ThreadId generated for ws order status: ${threadId}`,
                    user_id,
                    null,
                    {},
                    "Logging calls",
                    5,
                    null,
                    null,
                    threadId
                );
            } catch (error) {
                console.log("Activity log failed:", error.message);
            }
        });

        ws.on("message", async (data) => {
            try {
                const response = JSON.parse(data);
                // console.log("Received message:", response);
                if (response["order-status"]) {
                    await handleAngelOneOrderStatus(response["order-status"], response, ws.clientId);
                }
            } catch (error) {
                await create_user_activity(
                    `Error occurred for user while getting msg from angelOneWebsocketOrderStatus: ${user_id}`,
                    user_id,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null
                );
            }
        });


        ws.on("error", async (error) => {
            try {
                handleAngelOneWebSocketOrderStatusError(error);
            } catch (err) {
                const userId = ws.clientId || user_id;
                const errorMessage = error.message;

                if (errorMessage.split(" ").includes("403") || errorMessage.split(" ").includes("401")) {
                    ws.closedByUser = true;
                }

                await create_user_activity(
                    `Error occurred for user in angelOneWebsocketOrderStatus: ${userId}`,
                    userId,
                    null,
                    { error: err.message },
                    "Logging Bugs",
                    4,
                    null
                );
            }
        });

        ws.on("close", () => {
            const user_id = ws.clientId;
            clearInterval(ws.__heartbeatInterval);
            cleanupUser(user_id);

            console.warn(`WebSocket connection closed for user ${user_id}. Removing from active sockets.`);
            if (ws.closedByUser === true) {
                console.warn("Closed intentionally, not reconnecting.");
                return;
            }

            scheduleReconnect(user_id);

        });


    } catch (error) {
        const ws = userSockets[user_id];
        if (ws) {
            ws.closedByUser = true; 
        }
        cleanupUser(user_id);
        await create_user_activity(
            `Error occurred for user while connecting angelone websocket: ${user_id}`,
            user_id,
            null,
            { error: error.message },
            "Logging Bugs",
            4,
            null
        );
        throw error;
    }
}

const scheduleReconnect = (user_id) => {
    if (reconnectTimers[user_id]) return;

    reconnectBackoff[user_id] = reconnectBackoff[user_id] || 1000;

    const delay = Math.min(30000, reconnectBackoff[user_id]);

    console.log(`Reconnecting socket for user ${user_id} in ${delay} ms`);

    reconnectTimers[user_id] = setTimeout(async () => {
        delete reconnectTimers[user_id];

        if (userSockets[user_id] && userSockets[user_id].readyState === WebSocket.OPEN) {
            console.log(`User ${user_id} socket already connected. Reconnect cancelled.`);
            reconnectBackoff[user_id] = 1000; // reset backoff
            return;
        }

        try {
            const user = { userId: user_id };
            const traTradingService = await TradingService.create(user);
            await traTradingService.webSocketOrderStatus(user_id);
            reconnectBackoff[user_id] *= 2; // exponential backoff

            reconnectBackoff[user_id] = Math.min(reconnectBackoff[user_id], 30000);
        } catch (err) {
            console.log("Reconnect error:", err.message);
        }

    }, delay);
}

const cleanupUser = (user_id) => {
    const ws = userSockets[user_id];
    if (ws) {
        if (ws.__heartbeatInterval) clearInterval(ws.__heartbeatInterval);
    }

    delete userSockets[user_id];
    delete userSocketConnecting[user_id];
    delete reconnectTimers[user_id];
}

const closeWebSocketConnection = (user_id) => {
    const ws = userSockets[user_id];
    if (!ws) return;

    console.log(`Closing WebSocket connection for user ${user_id}`);
    ws.closedByUser = true;

    const closeSocketTimeout = setTimeout(() => {
        if (ws.__heartbeatInterval) clearInterval(ws.__heartbeatInterval);
        try { ws.close(); } catch { }
        delete userSockets[user_id];
    }, 5000);

    const previousCloseSocketTimeout = ws.closeSocketTimeout;
    clearTimeout(previousCloseSocketTimeout);
    ws.closeSocketTimeout = closeSocketTimeout;

}


const storeWebSocketResponseInWebSocketOrderStatusFile = async (orderStatusResponse) => {
    const filePath = path.join(__dirname, "brokerWebSocketOrderStatusResponse.log");
    // console.log("filePath",filePath);
    // fs.appendFileSync(filePath, JSON.stringify("orderStatusResponse") + "\n", "utf8");


    fs.appendFileSync(filePath, JSON.stringify(orderStatusResponse) + "\n", "utf8");
    console.log("orderStatusResponse", orderStatusResponse)
    // Append JSON as string + newline
    // fs.appendFileSync(filePath, JSON.stringify(orderData) + "\n", "utf8");

    // fs.writeFileSync(filePath, JSON.stringify(orderData) , "utf8");
}

// (async () => {
//     await storeWebSocketResponseInWebSocketOrderStatusFile();
// })()



async function handleAngelOneOrderStatus(orderStatus, response, user_id) {
    try {
        const brokerOrderId = response?.orderData?.orderid;
        const orderObject = await fetchOrderDetailsByBrokerOrderId(brokerOrderId);
        const ladderDetails = await fetchLadderDetails(orderObject?.order_ladder_id);

        switch (orderStatus) {
            case "AB00": // successful connection
                // console.log("after-successful connection", response);
                await handleExecutedOrdersOnRestart(user_id);
                break;

            case "AB01": // Order Open
                console.log("Order created:", response);
                // await handlePartialFilledOrder(orderObject, ladderDetails, response, user_id);
                // await storeWebSocketResponseInWebSocketOrderStatusFile(response)
                break;

            case "AB02": // Order Cancelled
                console.log("Order cancelled:", response);
                if (response?.orderData?.text == "Exchange Mass cancel") {
                    if (orderObject && orderObject.order_user_id == user_id) { // if this order is KOSH's app, then cancel
                        // await handleCancelOrdersByBroker(orderObject);
                    }
                }
                break;
            case "AB03": // Order Rejected
                await handleRejectedOrder(orderObject, ladderDetails, response, user_id);
                break;

            case "AB04": // Order modified
                console.log("Order modified:", response);
                break;

            case "AB05": // Order complete
                await handleCompletedOrder(orderObject, ladderDetails, "socket", user_id);
                break;

            case "AB06": // after market order req received
                console.log("after market order req received", response);
                break;

            case "AB07": // cancelled after market order
                console.log("cancelled after market order", response);
                break;

            case "AB08": // modify after market order req received
                console.log("modify after market order req received");
                break;

            case "AB09": // Order open pending ( partial executed )
                console.log("Order open pending", response);

                // await handlePartialOrder(orderObject, ladderDetails);
                break;

            case "AB10": // Order open pending ( partial executed )
                console.log("trigger pending", response);
                break;

            case "AB11": // Order open pending ( partial executed )
                // await handlePartialOrder(orderObject, ladderDetails);
                console.log("modify pending");
                break;

            default:
                console.log("Unknown order status:", orderStatus, response);
                break;
        } 
    } catch (error) {
        throw error
    }
}

async function handleRejectedOrder(orderObject, ladderDetails, response, user_id) {
    try {

        if (orderObject && orderObject.order_user_id == user_id) {
            const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
            const message = response.orderData.text;
            const match = message.match(/Low Price Range:(\d+\.\d+)\s+High Price Range:(\d+\.\d+)/);
            console.log("match", match);
            if (match) {
                await handleRejectedOrderDueToCircuitLimit(orderObject, response, match)
            }

            const openOrderList = await fetchUserNormalOpenOrder(orderObject.order_user_id, "REAL");
            if (openOrderList.length == 0) {
                closeWebSocketConnection(orderObject.order_user_id);
            }
            // await executeOrderForRealTrading(orderObject, isInitialBuyExecuted, "", orderObject.order_user_id, orderObject.order_trading_mode);
        }
    } catch (error) {
        console.log("Error in handleRejectedOrder: ", error);
        throw error;
    }
}

async function handleRejectedOrderDueToCircuitLimit(orderObject, response, match) {
    try {

        console.log("IN handleRejectedOrderDueToCircuitLimit");

        const timestamp = currentTime();
        const lowPrice = parseFloat(match[1]);
        const highPrice = parseFloat(match[2]);

        const gttOrderDetails = await dd_orders.findOne({
            where: {
                order_status: "OPEN",
                order_original_id: orderObject.order_original_id,
                broker_gtt_id: { [Op.ne]: null },
                broker_uid: null,
                order_follow_up: { [Op.ne]: "Cash_holding_order" },
                isDeletedOrders: false
            },
            raw: true
        })

        if (!gttOrderDetails) {
            const user = {
                broker: "AngelOne",
                userId: orderObject.order_user_id
            }
            const traTradingService = await TradingService.create(user);

            const stock_circuit_range = await dd_stock_price_range.findOne({
                attributes: ["ticker_id", "upperCircuitPrice", "lowerCircuitPrice", "deleted_stock"],
                where: { ticker_id: orderObject.order_ticker_id },
                raw: true
            })

            if (!response.orderData.symboltoken) {
                console.log("Error: symboltoken is missing from response.");
                return;
            }

            const ticker_details = await dd_ticker_list.findOne({
                attributes: ["ticker_id", "ticker_exchange", "ticker", "ticker_security_code"],
                where: { ticker_security_code: response.orderData.symboltoken },
                raw: true
            });

            const requestObj = {
                exchange: ticker_details.ticker_exchange,
                tradingsymbol: `${ticker_details.ticker}-EQ`,
                symboltoken: ticker_details.ticker_security_code
            }

            if (stock_circuit_range) {
                if (stock_circuit_range.deleted_stock == 1) {
                    const priceData = await getAngelOneLTPData(requestObj, orderObject.order_user_id);
                    await dd_stock_price_range.update(
                        {
                            price: convertToCurrency(priceData.ltp),
                            upperCircuitPrice: highPrice,
                            lowerCircuitPrice: lowPrice,
                            deleted_stock: 0,
                            updated_at: timestamp,
                        },
                        { where: { ticker_id: orderObject.order_ticker_id } }
                    )
                }
            } else {
                const priceData = await getAngelOneLTPData(requestObj, orderObject.order_user_id);
                const price_range_obj = {
                    ticker_id: ticker_details.ticker_id,
                    price: convertToCurrency(priceData.ltp),
                    upperCircuitPrice: highPrice,
                    lowerCircuitPrice: lowPrice,
                    ticker_name: ticker_details.ticker,
                    ticker_exchange: ticker_details.ticker_exchange,
                    created_at: timestamp,
                    updated_at: timestamp,
                }
                await dd_stock_price_range.create(price_range_obj);
            }

            const gttOrderObject = limitOrderToGtt(orderObject);
            const gtt_order_response = await traTradingService.placeGttOrder(gttOrderObject);
            if (gtt_order_response.status == true) {
                const broker_gtt_id = gtt_order_response?.data?.id;
                const orderDetails = await dd_orders.findOne({ where: { broker_gtt_id: broker_gtt_id }, raw: true });

                const type = `Open Order`;
                const jsonData = {};

                if (gttOrderObject.order_type == "BUY") {
                    jsonData.buy_entry = convertToCurrency(orderDetails.order_open_price);
                    jsonData.buyQuantity = convertToUnits(gttOrderObject.order_units);
                } else {
                    jsonData.sell_entry = convertToCurrency(orderDetails.order_open_price);
                    jsonData.sellQuantity = convertToUnits(gttOrderObject.order_units);
                }
                await dd_orders_trades.update(
                    { ot_order_id: orderDetails.order_id },
                    { where: { ot_order_id: orderObject.order_id } }
                );
                await create_user_activity(
                    `${orderObject.order_stock_name} (${orderObject.order_exchange}) Limit ${orderObject.order_type == "BUY" ? "Buy" : "Sell"} Order: ${orderObject.order_id} converted to GTT ${orderObject.order_type == "BUY" ? "Buy" : "Sell"} order: ${orderDetails.order_id}`,
                    gttOrderObject.order_user_id,
                    gttOrderObject.order_ladder_id,
                    jsonData,
                    type,
                    1,
                    null,
                );
                await startAngelOneSocketPrice(orderObject.order_user_id);
                await dd_orders.update({ order_status: "REJECTED_BY_BROKER" }, { where: { order_id: orderObject.order_id } });
            }
        }
    }
    catch (error) {
        console.log("Error in handleRejectedOrder: ", error);
        throw error;
    }
}

async function handleCompletedOrder(orderObject, ladderDetails, from, user_id) {
    try {
        const threadId = generateThreadId();
        await create_user_activity(
            `ThreadId generated for executed order status: ${threadId}`,
            user_id,
            null,
            { orderObject },
            "Logging calls",
            5,
            null,
            null,
            threadId
        );
        console.log("from", from, user_id)
        console.log("orderObject__handleCompletedOrder", orderObject)
        if (orderObject && orderObject.order_user_id == user_id) {// order already exist
            const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
            await executeOrderForRealTrading(orderObject, isInitialBuyExecuted, "", orderObject.order_user_id, orderObject.order_trading_mode);
        }
    } catch (error) {
        console.log("Error in handleCompletedOrder: ", error);
        // throw error;
    }
}

async function handlePartialOrder(orderObject, ladderDetails) {
    try {
        console.log("Order is partially executed:");
        // const responseMessage = await cancelPartialExecutedOrderForRealTrading(orderObject.order_user_id, orderObject.broker_order_id);
        if (responseMessage === "SUCCESS") {
            const user = {
                broker: "AngelOne",
                userId: orderObject.order_user_id
            }
            const traTradingService = await TradingService.create(user);
            const orderDetailsRes = await traTradingService.getOrderDetails({ broker_uid: responseMessage.data.uniqueorderid });
            if (orderDetailsRes.orderstatus === "cancelled") {
                await executeOrderForRealTrading(orderObject, ladderDetails.lad_initial_buy_executed ? false : true, "", orderObject.order_user_id, orderObject.order_trading_mode, "PARTIALLY_CLOSED");
            }
        }
    } catch (error) {
        console.log("Error in handlePartialOrder: ", error);
        throw error;
    }
}

const sendOrderNotification = async (orderObject, userId, title) => {
    try {
        const fcmTokenDetails = await dd_fcm_token.findOne({
            where: {
                fcm_user_id: userId
            },
            order: [['created_at', 'DESC']],
            raw: true,
        });

        if (!fcmTokenDetails?.fcm_token) {
            console.warn(`No FCM token found for user ID: ${userId}`);
            return;
        }

        const message = `Your ${orderObject.order_type} order for ${orderObject.order_stock_name} at ₹${orderObject.order_open_price} (${orderObject.order_units} units) has been executed on ${orderObject.order_exchange} under Ladder ${orderObject.order_ladder_name}. It was executed with Broker Order ID ${orderObject.broker_order_id}.`;

        await sendPushNotification(
            [fcmTokenDetails.fcm_token],
            title,
            message
        );

        console.log(`Push notification sent to user ID ${userId}`);
    } catch (error) {
        console.error(`Failed to send order execution notification:`, error);
    }
};

//central ...


const executeOrderForRealTrading = async (
    orderObject,
    isInitialBuy,
    res,
    userId,
    tradingMode,
    order_status
) => {
    const isAlreadyProcessing = await isOrderProcessStateAlreadyExistInRedis(orderObject);
    if (isAlreadyProcessing) {
        return;
    } else {
        await addOrderProcessState(orderObject);
    }
    try {
        const order = {
            id: orderObject.order_id,
            units: orderObject.order_units,
            price: orderObject.order_open_price,
            productType: "LIMIT",
            orderType: orderObject.order_type,
            tickerId: orderObject.order_ticker_id,
            userId: orderObject.order_user_id,
            tradingMode: tradingMode,
            broker_order_id: orderObject.broker_order_id,
            broker_uid: orderObject.broker_uid,
            order_status: order_status,
            orderObject: orderObject,
        };

        const stm = new Stm();

        console.log("orderObject in executeOrderForRealTrading", orderObject)


        const ladderDetails = await dd_ladders_implementation.findByPk(
            orderObject.order_ladder_id, { raw: true }
        );

        let brokerOrderDetails = await realTradingBroker(order); //change here 

        console.log("brokerOrderDetails", brokerOrderDetails);

        await sendOrderNotification(orderObject, orderObject.order_user_id, "Order Executed")
        if (orderObject.order_status == "CLOSED") {
            console.log("Order is already executed...", orderObject);
        }
        else if (orderObject.order_ladder_id == null &&
            brokerOrderDetails.status == "Executed" &&
            orderObject.order_follow_up == "NO_FOLLOW_UP"
        ) {
            await executeClosePositionSellOrderForRealTrading(
                res,
                order,
                orderObject,
                brokerOrderDetails,
                isInitialBuy
            );
        }
        else if (convertToCurrency(orderObject.order_open_price) < convertToCurrency(ladderDetails.lad_target_price)) {
            if (
                brokerOrderDetails.status == "Executed" &&
                orderObject.order_follow_up == "NO_FOLLOW_UP" &&
                orderObject.order_ladder_id !== null
            ) {
                await executeDeleteLadderSellOrderForRealTrading(
                    res,
                    order,
                    orderObject,
                    brokerOrderDetails,
                    ladderDetails,
                    isInitialBuy
                );
            }
            else if (
                brokerOrderDetails.status == "Executed" &&
                orderObject.order_follow_up == "PARTIAL_NO_FOLLOW_UP"
            ) {
                await executePartialNoFollowUpOrderForRealTrading(
                    res,
                    orderObject,
                    ladderDetails,
                    brokerOrderDetails,
                    order,
                    userId,
                );
            }
            else if (
                brokerOrderDetails.status == "Executed" &&
                (orderObject.order_follow_up == "ADD_CASH" || orderObject.order_follow_up == "WITHDRAW_CASH" )
            ) {
                await executeOrderForFomoBuySellOrderRealTrading(
                    orderObject,
                    ladderDetails.lad_id,
                    res,
                    userId,
                    tradingMode,
                    isInitialBuy,
                    brokerOrderDetails
                );
            }
            else if (
                orderObject.order_follow_up == "MODIFY_TARGET" &&
                brokerOrderDetails.status == "Executed"
            ) {
                await handleExecutionOfModifyTargetOrder(
                    orderObject,
                    ladderDetails,
                    brokerOrderDetails,
                    order,
                    userId,
                    res
                );
            }
            else if (
                brokerOrderDetails.status == "Executed" &&
                orderObject.order_follow_up == "replicate_trade_no_follow_up"
            ) {
                await handleExecutionOfReplicateTradeOrder(
                    orderObject,
                    ladderDetails,
                    brokerOrderDetails,
                    isInitialBuy,
                    order,
                    userId,
                    res,
                );
            }
            else if (
                brokerOrderDetails.orderType == "SELL" &&
                brokerOrderDetails.status == "Executed" &&
                orderObject.order_follow_up == "reduce_trade_no_follow_up"
            ) {
                await handleExecutionOfReduceTradeOrder(
                    orderObject,
                    ladderDetails,
                    brokerOrderDetails,
                    isInitialBuy,
                    order,
                    userId,
                    res
                );
            }
            else if (
                isInitialBuy == true &&
                brokerOrderDetails.status == "Executed" &&
                brokerOrderDetails.orderType == "BUY"
            ) {
                // await scheduleCronJob(
                //     userId,
                //     orderObject.order_ladder_id,
                //     res,
                //     orderObject.order_id
                // );

                let type = `BUY Trade Execute`;
                let jsonData = {};

                jsonData.trade_exe_price = convertToCurrency(
                    brokerOrderDetails.executedPrice
                );
                jsonData.ticketNumber = order.id;
                jsonData.buyQuantity = order.units;

                await create_user_activity(
                    `${orderObject.order_id} ${orderObject.order_stock_name} (${orderObject.order_exchange}) BUY Order Executed.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    jsonData,
                    type,
                    1,
                    null,
                    res
                );

                const initial_order_executed_time = new Date();
                await dd_ladders_implementation.update(
                    { lad_initial_order_executed_time: initial_order_executed_time },
                    { where: { lad_id: ladderDetails.lad_id } }
                );

                const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

                await create_user_activity(
                    `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
                    order.price,
                    ladderDetails.lad_default_buy_sell_quantity,
                    ladderDetails.lad_step_size,
                    order.units,
                    ladderDetails.future_stock_to_buy,
                    isInitialBuy
                );


                await create_user_activity(
                    `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
                    ladderDetails,
                    brokerOrderDetails.executedUnits,
                    currentFutureStockToBuy
                );

                await create_user_activity(
                    `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                await updateAccountUnallocatedAndLadderCashAllocated(orderObject, cashGain, cashNeededForCurrentOrder, ladderDetails);

                const extraCashGenerated = 0;

                await create_user_activity(
                    `Extra cash generated for initial order ${order.id} : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                await updateOrdersTradeStatusParameters(
                    orderObject.order_id,
                    "CLOSED",
                    brokerOrderDetails.executedUnits,
                    cashGain,
                    "BUY",
                    brokerOrderDetails.executedPrice,
                    res
                );

                await updateOrdersTradePerformanceParameters(
                    orderObject.order_id,
                    null,
                    res
                );
                const orderTradeData = await updateOrdersTradeRelationParameters(
                    orderObject.order_id,
                    null,
                    orderObject.order_ladder_id,
                    null,
                    res
                );

                await updateOrderStatusParameters(
                    orderObject.order_id,
                    "CLOSED",
                    brokerOrderDetails.executedUnits,
                    cashGain,
                    brokerOrderDetails.executedPrice,
                    orderObject.order_lad_current_quantity,
                    orderTradeData.trade_total_units, //unsettedUnits
                    orderTradeData.ot_order_closed_units,
                    orderTradeData.ot_trade_units, //settledUnits
                    res,
                    isInitialBuy, //true,
                    cashNeededForCurrentOrder
                );
                await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
                await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
                await updateOrderPerformanceParameters(
                    orderObject.order_id,
                    null,
                    extraCashGenerated,
                    res
                );

                const createdTradeDetails = await createTrade(
                    orderObject.order_id,
                    cashGain,
                    0,
                    extraCashGenerated,
                    res
                );

                await create_user_activity(
                    `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Trade created",
                    2,
                    null,
                    res
                );

                const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);

                await create_user_activity(
                    `Calculate cash needed for previous order ${cashNeededForPreviousOrder}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                const differenceInPrevAndCurrentcashNeededOfALadder =
                    cashNeededForCurrentOrder - cashNeededForPreviousOrder;
                if (createdTradeDetails.status == true) {
                    await updateLadderStatusParameters(
                        createdTradeDetails.data.trade_ladder_id,
                        cashGain,
                        createdTradeDetails.data.trade_execution_price,
                        createdTradeDetails.data.trade_total_units,
                        true,
                        orderObject.order_open_price,
                        cashNeededForCurrentOrder,
                        res,
                        brokerOrderDetails,
                        currentFutureStockToBuy
                    );
                    await updateLadderRelationParameters(
                        createdTradeDetails.data.trade_ladder_id,
                        createdTradeDetails.data.trade_id,
                        null,
                        res
                    );
                    await updateLadderPerformanceParameters(
                        orderObject.order_ladder_id,
                        extraCashGenerated,
                        null,
                        res
                    );

                    await updateLadderCalculatedParameters(
                        orderObject.order_ladder_id,
                        cashGain,
                        res
                    );

                    await updateOrdersTradeRelationParameters(
                        orderObject.order_id,
                        createdTradeDetails.data.trade_id,
                        null,
                        null,
                        res
                    );
                }

                await updateLadderRecentOrderAndPrevNextParameters(
                    orderObject.order_ladder_id,
                    orderObject.order_id
                );

                const checkTickerPositionExist = await dd_positions.findOne({ where: { postn_ticker_id: orderObject.order_ticker_id, postn_user_id: orderObject.order_user_id, postn_trading_mode: orderObject.order_trading_mode, postn_position_status: "OPEN", isDeletedPosition: false } })

                const positionDetails = await createOrUpdatePosition(
                    cashGain,
                    brokerOrderDetails.executedUnits,
                    0,
                    extraCashGenerated,
                    orderObject,
                    cashGain,
                    res,
                    brokerOrderDetails
                );

                if (checkTickerPositionExist) {
                    await updateLadderRelationParameters(orderObject.order_ladder_id, null, positionDetails.postn_id, res);

                    const total_tax_cost = await dd_ladders_implementation.sum('total_tax_cost', {
                        where: {
                            lad_position_id: positionDetails.postn_id,
                            isDeleteLadImp: false,
                        }
                    });

                    const actual_brokerage_cost = await dd_ladders_implementation.sum('actual_brokerage_cost', {
                        where: {
                            lad_position_id: positionDetails.postn_id,
                            isDeleteLadImp: false,
                        }
                    });

                    await dd_positions.update(
                        { total_tax_cost: (convertToCurrency(total_tax_cost)).toFixed(2), actual_brokerage_cost: (convertToCurrency(actual_brokerage_cost)).toFixed(2) },
                        { where: { postn_id: positionDetails.postn_id } }
                    );

                    await updateOrdersTradeRelationParameters(orderObject.order_id, null, null, positionDetails.postn_id, res);
                    await updateOrderRelationParameters(orderObject.order_id, positionDetails.postn_id, res);
                }

                // console.log("positionDetails_____", positionDetails)

                await updateAccountPerformanceParameters(
                    orderObject,
                    0,
                    extraCashGenerated
                );

                const accountUpdateObj = {
                    oldLadderCashLeft: ladderDetails.lad_cash_left,
                    cashGain: cashGain,
                    ladderAllocatedCash: ladderDetails.lad_cash_allocated,
                    ladderOldCashGain: ladderDetails.lad_cash_gain,
                }

                await updateAccountCalculatedValuesParameters(
                    orderObject,
                    cashGain,
                    differenceInPrevAndCurrentcashNeededOfALadder,
                    accountUpdateObj
                );


                await updateCumulativeExtraCashGenerated(
                    orderObject.order_ladder_id,
                    orderObject.order_id,
                    userId,
                    res
                );

                if (createdTradeDetails.status == true) {
                    await updateTradeRelationParameters(
                        createdTradeDetails.data.trade_id,
                        positionDetails.postn_id,
                        res
                    );
                }

                const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
                    orderObject.order_ladder_id
                );

                await create_user_activity(
                    `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
                    order.userId,
                    ladderDetails.lad_id,
                    {},
                    "Fetch Details",
                    3,
                    null,
                    res
                );

                const ladderStepSize = await fetchLadderStepSize(
                    orderObject.order_ladder_id
                );

                await create_user_activity(
                    `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
                    order.userId,
                    ladderDetails.lad_id,
                    {},
                    "Fetch Details",
                    3,
                    null,
                    res
                );

                const dummyPricesAndQtyObject = await checkWithPrice(
                    convertToCurrency(brokerOrderDetails.executedPrice),
                    convertToUnits(orderObject.order_units),
                    null,
                    convertToCurrency(orderObject.order_open_price),
                    null,
                    convertToUnits(orderObject.order_units),
                    convertToCurrency(ladderStepSize),
                    convertToUnits(ladderDefaultBuySellQty)
                );

                const limitOrderBuyPrice = dummyPricesAndQtyObject[2];
                const limitOrderBuyQty = dummyPricesAndQtyObject[3];
                const limitOrderSellPrice = dummyPricesAndQtyObject[0];
                const limitOrderSellQty = dummyPricesAndQtyObject[1];

                await create_user_activity(
                    `Validating new limit orders: \nBuy Price: ${limitOrderBuyPrice} and Buy Quantity: ${limitOrderBuyQty}, \nSell Price: ${limitOrderSellPrice} and Sell Quantity: ${limitOrderSellQty}`,
                    order.userId,
                    ladderDetails.lad_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                if (createdTradeDetails.status == true) {
                    const orderValidationDetails = await handleLimitOrdersValidations(
                        orderObject.order_id,
                        orderObject.order_user_id,
                        limitOrderBuyPrice,
                        limitOrderBuyQty,
                        limitOrderSellPrice,
                        limitOrderSellQty,
                        res
                    );

                    const createOrderList = await handleLimitOrders(
                        orderObject.order_id,
                        orderObject.order_user_id,
                        createdTradeDetails.data.trade_id,
                        limitOrderBuyPrice,
                        limitOrderBuyQty,
                        limitOrderSellPrice,
                        limitOrderSellQty,
                        orderValidationDetails.tradesToSettle,
                        res,
                    );

                    for (const order of createOrderList) {
                        await reduceOrderExtremeOrderNotExecuted(order)
                    }
                }
            } else if (
                isInitialBuy == false &&
                brokerOrderDetails.status == "Executed" &&
                brokerOrderDetails.orderType == "BUY"
            ) {
                console.log("BUY Order Executed.");
                // await scheduleCronJob(
                //     userId,
                //     orderObject.order_ladder_id,
                //     res,
                //     orderObject.order_id
                // );

                let type = `BUY Trade Execute`;
                let jsonData = {};

                jsonData.trade_exe_price = convertToCurrency(
                    brokerOrderDetails.executedPrice
                );
                jsonData.ticketNumber = order.id;
                jsonData.buyQuantity = order.units;

                await create_user_activity(
                    `${orderObject.order_id} ${orderObject.order_stock_name} (${orderObject.order_exchange}) BUY Order Executed.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    jsonData,
                    type,
                    1,
                    null,
                    res
                );

                type = `sellOrderClosed`;

                const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

                await create_user_activity(
                    `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
                    order.price,
                    ladderDetails.lad_default_buy_sell_quantity,
                    ladderDetails.lad_step_size,
                    order.units,
                    ladderDetails.future_stock_to_buy,
                );

                await create_user_activity(
                    `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
                    ladderDetails,
                    brokerOrderDetails.executedUnits,
                    currentFutureStockToBuy
                );

                await create_user_activity(
                    `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                const extraCashGenerated = stm.calculateExtraCashGenerated(
                    ladderDetails.lad_cash_needed,
                    cashGain,
                    cashNeededForCurrentOrder
                );

                await create_user_activity(
                    `Extra cash generated for order ${order.id} : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                await updateOrdersTradeStatusParameters(
                    orderObject.order_id,
                    "CLOSED",
                    brokerOrderDetails.executedUnits,
                    cashGain,
                    "BUY",
                    brokerOrderDetails.executedPrice,
                    res
                );
                await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
                await updateOrdersTradePerformanceParameters(
                    orderObject.order_id,
                    null,
                    res
                );
                const orderTradeData = await updateOrdersTradeRelationParameters(
                    orderObject.order_id,
                    null,
                    orderObject.order_ladder_id,
                    null,
                    res
                );

                await updateOrderStatusParameters(
                    orderObject.order_id,
                    "CLOSED",
                    brokerOrderDetails.executedUnits,
                    cashGain,
                    brokerOrderDetails.executedPrice,
                    orderObject.order_lad_current_quantity,
                    orderTradeData.trade_total_units, //unsettedUnits
                    orderTradeData.ot_order_closed_units,
                    orderTradeData.ot_trade_units,
                    res,
                    false,
                    cashNeededForCurrentOrder
                );

                await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
                await updateOrderPerformanceParameters(
                    orderObject.order_id,
                    null,
                    extraCashGenerated,
                    res
                );

                console.log("Updating cumulative extra cash generated.");
                await updateCumulativeExtraCashGenerated(
                    orderObject.order_ladder_id,
                    orderObject.order_id,
                    userId,
                    res
                );

                const createdTradeDetails = await createTrade(
                    orderObject.order_id,
                    cashGain,
                    0,
                    extraCashGenerated,
                    res
                );

                await create_user_activity(
                    `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Trade created",
                    2,
                    null,
                    res
                );

                const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);

                await create_user_activity(
                    `Calculate cash needed for previous order: ${cashNeededForPreviousOrder}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );
                const differenceInPrevAndCurrentcashNeededOfALadder =
                    cashNeededForCurrentOrder - cashNeededForPreviousOrder;
                if (createdTradeDetails.status == true) {
                    await updateLadderStatusParameters(
                        createdTradeDetails.data.trade_ladder_id,
                        cashGain,
                        createdTradeDetails.data.trade_execution_price,
                        createdTradeDetails.data.trade_total_units,
                        true,
                        orderObject.order_open_price,
                        cashNeededForCurrentOrder,
                        res,
                        brokerOrderDetails,
                        currentFutureStockToBuy
                    );

                    await updateLadderRelationParameters(
                        createdTradeDetails.data.trade_ladder_id,
                        createdTradeDetails.data.trade_id,
                        null,
                        res
                    );

                    await updateLadderPerformanceParameters(
                        orderObject.order_ladder_id,
                        extraCashGenerated,
                        null,
                        res
                    );

                    await updateLadderCalculatedParameters(
                        orderObject.order_ladder_id,
                        cashGain,
                        res
                    );

                    await updateOrdersTradeRelationParameters(
                        orderObject.order_id,
                        createdTradeDetails.data.trade_id,
                        null,
                        null,
                        res
                    );
                }

                await updateLadderRecentOrderAndPrevNextParameters(
                    orderObject.order_ladder_id,
                    orderObject.order_id
                );

                const positionDetails = await createOrUpdatePosition(
                    cashGain,
                    brokerOrderDetails.executedUnits,
                    0,
                    extraCashGenerated,
                    orderObject,
                    cashGain,
                    res,
                    brokerOrderDetails
                );

                await updateAccountPerformanceParameters(
                    orderObject,
                    0,
                    extraCashGenerated
                );
                const accountUpdateObj = {
                    oldLadderCashLeft: ladderDetails.lad_cash_left,
                    cashGain: cashGain,
                    ladderAllocatedCash: ladderDetails.lad_cash_allocated,
                    ladderOldCashGain: ladderDetails.lad_cash_gain,
                }
                await updateAccountCalculatedValuesParameters(
                    orderObject,
                    cashGain,
                    differenceInPrevAndCurrentcashNeededOfALadder,
                    accountUpdateObj
                );
                if (createdTradeDetails.status == true) {
                    await updateTradeRelationParameters(
                        createdTradeDetails.data.trade_id,
                        positionDetails.postn_id,
                        res
                    );
                }

                const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
                    orderObject.order_ladder_id
                );

                await create_user_activity(
                    `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
                    order.userId,
                    ladderDetails.lad_id,
                    {},
                    "Fetch Details",
                    3,
                    null,
                    res
                );

                const ladderStepSize = await fetchLadderStepSize(
                    orderObject.order_ladder_id
                );

                await create_user_activity(
                    `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
                    order.userId,
                    ladderDetails.lad_id,
                    {},
                    "Fetch Details",
                    3,
                    null,
                    res
                );

                const ladderQuantity = await fetchLadderQuantity(
                    orderObject.order_ladder_id
                );

                await create_user_activity(
                    `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
                    order.userId,
                    ladderDetails.lad_id,
                    {},
                    "Fetch Details",
                    3,
                    null,
                    res
                );

                const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
                    orderObject.order_ladder_id,
                    orderObject.order_id,
                    "BUY",
                    res
                );

                const orderToCancel = await dd_orders.findOne({
                    where: {
                        order_ladder_id: ladderDetails.lad_id,
                        previous_ladder_order_id:
                            orderObject?.previous_ladder_order_id || null,
                        order_status: "OPEN",
                        order_id: { [Op.ne]: orderObject.order_id },
                        order_follow_up: { [Op.ne]: "Cash_holding_order" },
                        isDeletedOrders: false
                    },
                    raw: true,
                });

                if (orderToCancel) {
                    await create_user_activity(
                        `Order to cancel is ${orderToCancel.order_id}.`,
                        userId,
                        ladderDetails.lad_id,
                        {},
                        "Calculate Details",
                        2,
                        null,
                        res
                    );

                    if (orderToCancel.broker_gtt_id) {
                        await cancelGTTRealOrder(orderToCancel);
                    } else {
                        await cancelRealOrder(orderToCancel);
                    }

                    type = `sellOrderClosed`;
                    await create_user_activity(
                        `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) Sell Order Closed. ${orderToCancel.order_id}`,
                        order.userId,
                        orderObject.order_ladder_id,
                        jsonData,
                        type,
                        1,
                        null,
                        res
                    );
                } else {
                    const orderList = await dd_orders.findAll({
                        where: {
                            order_ladder_id: ladderDetails.lad_id,
                            order_status: "OPEN",
                            isDeletedOrders: false,
                            order_id: { [Op.ne]: orderObject.order_id },
                            order_follow_up: { [Op.ne]: "Cash_holding_order" },
                        },
                        raw: true
                    });

                    if (orderList.length == 1) {
                        const orderToCancel = await dd_orders.findOne({
                            where: {
                                order_ladder_id: ladderDetails.lad_id,
                                order_status: "OPEN",
                                isDeletedOrders: false,
                                order_id: { [Op.ne]: orderObject.order_id },
                                order_follow_up: { [Op.ne]: "Cash_holding_order" },
                            },
                            raw: true
                        });

                        await create_user_activity(
                            `Order to cancel is ${orderToCancel.order_id}.`,
                            userId,
                            ladderDetails.lad_id,
                            {},
                            "Calculate Details",
                            2,
                            null,
                            res
                        );

                        if (orderToCancel.broker_gtt_id) {
                            await cancelGTTRealOrder(orderToCancel);
                        } else {
                            await cancelRealOrder(orderToCancel);
                        }

                        type = `sellOrderClosed`;
                        await create_user_activity(
                            `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) Sell Order Closed. ${orderToCancel.order_id}`,
                            order.userId,
                            orderObject.order_ladder_id,
                            jsonData,
                            type,
                            1,
                            null,
                            res
                        );

                    }
                }

                // let price = null;
                // if (tradingMode == "SIMULATION-PAPER") {
                //     price = tickerActualPrice[0].us_simulated_price;
                // } else if (tradingMode == "REALTIME-PAPER") {
                //     price = tickerActualPrice[0].us_ltp_provided_by_broker;
                // } else if (tradingMode == "REAL") {
                //     price = tickerActualPrice[0].us_ltp_provided_by_broker;
                // }
                const result = await checkWithPrice(
                    convertToCurrency(brokerOrderDetails.executedPrice),
                    ladderQuantity,
                    ladderOpenOrderDetails.sellPrice,
                    ladderOpenOrderDetails.buyPrice,
                    Math.abs(ladderOpenOrderDetails.sellQty),
                    ladderOpenOrderDetails.buyQty,
                    ladderStepSize,
                    ladderDefaultBuySellQty
                );

                await create_user_activity(
                    `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
                    userId,
                    ladderDetails.lad_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                if (createdTradeDetails.status == true) {
                    if (result[4] == true) {
                        const limitOrderBuyPrice = result[2];
                        const limitOrderBuyQty = result[3];
                        const limitOrderSellPrice = result[0];
                        const limitOrderSellQty = result[1];

                        const orderValidationDetails = await handleLimitOrdersValidations(
                            orderObject.order_id,
                            orderObject.order_user_id,
                            limitOrderBuyPrice,
                            limitOrderBuyQty,
                            limitOrderSellPrice,
                            limitOrderSellQty,
                            res
                        );

                        const createOrderList = await handleLimitOrders(
                            orderObject.order_id,
                            orderObject.order_user_id,
                            createdTradeDetails.data.trade_id,
                            limitOrderBuyPrice,
                            limitOrderBuyQty,
                            limitOrderSellPrice,
                            limitOrderSellQty,
                            orderValidationDetails.tradesToSettle,
                            res,
                        );

                        for (const order of createOrderList) {
                            await reduceOrderExtremeOrderNotExecuted(order)
                        }
                    }
                }
            } else if (
                isInitialBuy == false &&
                brokerOrderDetails.status == "Executed" &&
                brokerOrderDetails.orderType == "SELL"
            ) {
                // await scheduleCronJob(
                //     userId,
                //     orderObject.order_ladder_id,
                //     res,
                //     orderObject.order_id
                // );

                const trade = await dd_trades.findOne({
                    where: {
                        trade_ladder_id: orderObject.order_ladder_id,
                        trade_status: "UNSETTLED",
                    },
                    order: [["createdAt", "DESC"]],
                    raw: true,
                });

                const purchasePrice = trade.trade_execution_price;

                let type = `SELL Trade Execute`;
                let jsonData = {};

                jsonData.trade_exe_price = convertToCurrency(
                    brokerOrderDetails.executedPrice
                );
                jsonData.ticketNumber = order.id;
                jsonData.sellQuantity = order.units;
                jsonData.profit = convertToCurrency((
                    -order.units *
                    (convertToCurrency(brokerOrderDetails.executedPrice) -
                        convertToCurrency(purchasePrice))
                ).toFixed(2));

                await create_user_activity(
                    `${orderObject.order_id} ${orderObject.order_stock_name} (${orderObject.order_exchange}) Sell Order Executed.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    jsonData,
                    type,
                    1,
                    null,
                    res
                );

                const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

                await create_user_activity(
                    `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
                    order.price,
                    ladderDetails.lad_default_buy_sell_quantity,
                    ladderDetails.lad_step_size,
                    order.units,
                    ladderDetails.future_stock_to_buy,
                );

                await create_user_activity(
                    `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );
                const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
                    ladderDetails,
                    brokerOrderDetails.executedUnits,
                    currentFutureStockToBuy
                );

                await create_user_activity(
                    `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                const extraCashGenerated = stm.calculateExtraCashGenerated(
                    ladderDetails.lad_cash_needed,
                    cashGain,
                    cashNeededForCurrentOrder
                );

                await create_user_activity(
                    `Extra cash generated for order ${order.id} : ${extraCashGenerated}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );

                const { totalRealizedProfit, totalUnsoldStockCashGain } =
                    await calculateRealizedProfitAndUnsoldStocksCashGain(
                        brokerOrderDetails.executedUnits,
                        brokerOrderDetails.executedPrice,
                        orderObject.order_ladder_id,
                        extraCashGenerated,
                        res
                    );

                await create_user_activity(
                    `Calculated totalRealizedProfit & totalUnsoldStockCashGain: ${totalRealizedProfit} & ${totalUnsoldStockCashGain}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );
                await updateOrderTradesParameters(
                    orderObject.order_id,
                    brokerOrderDetails.executedUnits,
                    brokerOrderDetails.executedPrice
                );

                await updateOrdersTradePerformanceParameters(
                    orderObject.order_id,
                    totalRealizedProfit,
                    res
                );
                const orderTradeData = await updateOrdersTradeRelationParameters(
                    orderObject.order_id,
                    null,
                    orderObject.order_ladder_id,
                    null,
                    res
                );

                await updateOrderStatusParameters(
                    orderObject.order_id,
                    "CLOSED",
                    brokerOrderDetails.executedUnits,
                    cashGain,
                    brokerOrderDetails.executedPrice,
                    orderObject.order_lad_current_quantity,
                    orderTradeData.trade_total_units, //total trade units
                    orderTradeData.ot_order_closed_units,
                    orderTradeData.ot_trade_units,
                    res,
                    false,
                    cashNeededForCurrentOrder
                );
                await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
                await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
                await updateOrderPerformanceParameters(
                    orderObject.order_id,
                    totalRealizedProfit,
                    extraCashGenerated,
                    res
                );

                const previousTradeId = await findPreviousTradeId(
                    orderObject.order_ladder_id,
                    orderObject.order_user_id,
                    res
                );

                await create_user_activity(
                    `Fetching previousTradeId: ${previousTradeId}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Fetch & Update",
                    3,
                    null,
                    res
                );

                const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);

                await create_user_activity(
                    `Calculate cash needed for previous order: ${cashNeededForPreviousOrder}.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );
                const differenceInPrevAndCurrentcashNeededOfALadder =
                    cashNeededForCurrentOrder - cashNeededForPreviousOrder;
                await updateLadderStatusParameters(
                    orderObject.order_ladder_id,
                    cashGain,
                    brokerOrderDetails.executedPrice,
                    orderObject.order_units,
                    true,
                    orderObject.order_open_price,
                    cashNeededForCurrentOrder,
                    res,
                    brokerOrderDetails,
                    currentFutureStockToBuy
                );
                await updateLadderRelationParameters(
                    orderObject.order_ladder_id,
                    previousTradeId,
                    null,
                    res
                );
                await updateLadderPerformanceParameters(
                    orderObject.order_ladder_id,
                    extraCashGenerated,
                    totalRealizedProfit,
                    res
                );
                await updateLadderCalculatedParameters(
                    orderObject.order_ladder_id,
                    totalUnsoldStockCashGain,
                    res
                );
                await updateOrdersTradeRelationParameters(
                    orderObject.order_id,
                    previousTradeId,
                    null,
                    null,
                    res
                );
                await updateLadderRecentOrderAndPrevNextParameters(
                    orderObject.order_ladder_id,
                    orderObject.order_id
                );
                const positionDetails = await createOrUpdatePosition(
                    cashGain,
                    brokerOrderDetails.executedUnits,
                    totalRealizedProfit,
                    extraCashGenerated,
                    orderObject,
                    totalUnsoldStockCashGain,
                    res,
                    brokerOrderDetails
                );
                await updateAccountPerformanceParameters(
                    orderObject,
                    totalRealizedProfit,
                    extraCashGenerated
                );
                const accountUpdateObj = {
                    oldLadderCashLeft: ladderDetails.lad_cash_left,
                    cashGain: cashGain,
                    ladderAllocatedCash: ladderDetails.lad_cash_allocated,
                    ladderOldCashGain: ladderDetails.lad_cash_gain,
                }
                await updateAccountCalculatedValuesParameters(
                    orderObject,
                    totalUnsoldStockCashGain,
                    differenceInPrevAndCurrentcashNeededOfALadder,
                    accountUpdateObj
                );
                await updateTradeRelationParameters(
                    previousTradeId,
                    positionDetails.postn_id,
                    res
                );
                let ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
                    orderObject.order_ladder_id
                );

                await create_user_activity(
                    `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
                    order.userId,
                    ladderDetails.lad_id,
                    {},
                    "Fetch Details",
                    3,
                    null,
                    res
                );

                const ladderStepSize = await fetchLadderStepSize(
                    orderObject.order_ladder_id
                );

                await create_user_activity(
                    `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
                    order.userId,
                    ladderDetails.lad_id,
                    {},
                    "Fetch Details",
                    3,
                    null,
                    res
                );

                const ladderQuantity = await fetchLadderQuantity(
                    orderObject.order_ladder_id
                );

                await create_user_activity(
                    `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
                    order.userId,
                    ladderDetails.lad_id,
                    {},
                    "Fetch Details",
                    3,
                    null,
                    res
                );

                const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
                    orderObject.order_ladder_id,
                    orderObject.order_id,
                    "SELL",
                    res
                );

                const orderToCancel = await dd_orders.findOne({
                    where: {
                        order_ladder_id: ladderDetails.lad_id,
                        previous_ladder_order_id: orderObject?.previous_ladder_order_id || null,
                        order_status: "OPEN",
                        order_id: { [Op.ne]: orderObject.order_id },
                        order_follow_up: { [Op.ne]: "Cash_holding_order" },
                        isDeletedOrders: false
                    },
                    raw: true,
                });

                if (orderToCancel) {
                    await create_user_activity(
                        `Order to cancel is ${orderToCancel.order_id}.`,
                        userId,
                        ladderDetails.lad_id,
                        {},
                        "Calculate Details",
                        2,
                        null,
                        res
                    );
                    if (orderToCancel.broker_gtt_id) {
                        await cancelGTTRealOrder(orderToCancel);
                    } else {
                        await cancelRealOrder(orderToCancel);
                    }

                    type = `buyOrderClosed`;
                    await create_user_activity(
                        `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) Buy Order Closed. ${orderToCancel.order_id}`,
                        order.userId,
                        orderObject.order_ladder_id,
                        jsonData,
                        type,
                        1,
                        null,
                        res
                    );
                } else {
                    const orderList = await dd_orders.findAll({
                        where: {
                            order_ladder_id: ladderDetails.lad_id,
                            order_status: "OPEN",
                            isDeletedOrders: false,
                            order_follow_up: { [Op.ne]: "Cash_holding_order" },
                            order_id: { [Op.ne]: orderObject.order_id }
                        },
                        raw: true
                    });

                    if (orderList.length == 1) {
                        const orderToCancel = await dd_orders.findOne({
                            where: {
                                order_ladder_id: ladderDetails.lad_id,
                                order_status: "OPEN",
                                isDeletedOrders: false,
                                order_follow_up: { [Op.ne]: "Cash_holding_order" },
                                order_id: { [Op.ne]: orderObject.order_id }
                            },
                            raw: true
                        });

                        await create_user_activity(
                            `Order to cancel is ${orderToCancel.order_id}.`,
                            userId,
                            ladderDetails.lad_id,
                            {},
                            "Calculate Details",
                            2,
                            null,
                            res
                        );
                        if (orderToCancel.broker_gtt_id) {
                            await cancelGTTRealOrder(orderToCancel);
                        } else {
                            await cancelRealOrder(orderToCancel);
                        }

                        type = `sellOrderClosed`;
                        await create_user_activity(
                            `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) Sell Order Closed. ${orderToCancel.order_id}`,
                            order.userId,
                            orderObject.order_ladder_id,
                            jsonData,
                            type,
                            1,
                            null,
                            res
                        );

                    }
                }

                await updateOrderPerformanceParameters(
                    orderObject.order_id,
                    totalRealizedProfit,
                    extraCashGenerated,
                    res
                );

                const result = await checkWithPrice(
                    convertToCurrency(brokerOrderDetails.executedPrice),
                    ladderQuantity,
                    ladderOpenOrderDetails.sellPrice,
                    ladderOpenOrderDetails.buyPrice,
                    Math.abs(ladderOpenOrderDetails.sellQty),
                    ladderOpenOrderDetails.buyQty,
                    ladderStepSize,
                    ladderDefaultBuySellQty
                );
                await create_user_activity(
                    `Validating new limit order: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
                    userId,
                    ladderDetails.lad_id,
                    {},
                    "Calculate Details",
                    2,
                    null,
                    res
                );
                await updateCumulativeExtraCashGenerated(
                    orderObject.order_ladder_id,
                    orderObject.order_id,
                    userId,
                    res
                );
                if (result[4] == true) {
                    const limitOrderBuyPrice = result[2];
                    let limitOrderBuyQty = result[3];
                    const limitOrderSellPrice = result[0];
                    let limitOrderSellQty = result[1];

                    if (
                        ladderQuantity <= ladderDefaultBuySellQty &&
                        ladderQuantity != 0
                    ) {
                        limitOrderSellQty = ladderQuantity;
                        limitOrderBuyQty = ladderDefaultBuySellQty;
                    }
                    const orderValidationDetails = await handleLimitOrdersValidations(
                        orderObject.order_id,
                        orderObject.order_user_id,
                        limitOrderBuyPrice,
                        limitOrderBuyQty,
                        limitOrderSellPrice,
                        limitOrderSellQty,
                        res
                    );

                    const createOrderList = await handleLimitOrders(
                        orderObject.order_id,
                        orderObject.order_user_id,
                        previousTradeId,
                        limitOrderBuyPrice,
                        limitOrderBuyQty,
                        limitOrderSellPrice,
                        limitOrderSellQty,
                        orderValidationDetails.tradesToSettle,
                        res,
                    );

                    for (const order of createOrderList) {
                        await reduceOrderExtremeOrderNotExecuted(order)
                    }
                }
            }
        }
        else {
            const buyOrder = await dd_orders.findOne({
                where: {
                    order_type: "BUY",
                    previous_ladder_order_id: orderObject.previous_ladder_order_id,
                    order_status: "OPEN",
                    order_id: { [Op.ne]: orderObject.order_id },
                },
                attributes: ["order_id"],
                raw: true,
            });

            if (buyOrder) {
                if (
                    isInitialBuy == false &&
                    brokerOrderDetails.status == "Executed" &&
                    brokerOrderDetails.orderType == "SELL"
                ) {
                    let type = `SELL Trade Execute`;
                    let jsonData = {};

                    const trade = await dd_trades.findOne({
                        where: {
                            trade_ladder_id: orderObject.order_ladder_id,
                            trade_status: "UNSETTLED",
                        },
                        order: [["createdAt", "DESC"]],
                        raw: true,
                    });

                    const purchasePrice = trade.trade_execution_price;

                    jsonData.trade_exe_price = convertToCurrency(
                        brokerOrderDetails.executedPrice
                    );
                    jsonData.ticketNumber = order.id;
                    jsonData.sellQuantity = order.units;
                    jsonData.profit = convertToCurrency(
                        (
                            -order.units *
                            (convertToCurrency(brokerOrderDetails.executedPrice) -
                                convertToCurrency(purchasePrice))
                        ).toFixed(2)
                    );
                    jsonData.level = 1;

                    await create_user_activity(
                        `${orderObject.order_id} ${orderObject.order_stock_name} (${orderObject.order_exchange}) Sell Order Executed.`,
                        order.userId,
                        orderObject.order_ladder_id,
                        jsonData,
                        type,
                        res
                    );

                    const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

                    await create_user_activity(
                        `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
                        order.userId,
                        orderObject.order_ladder_id,
                        {},
                        "Calculate Details",
                        2,
                        null,
                        res
                    );


                    const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
                        order.price,
                        ladderDetails.lad_default_buy_sell_quantity,
                        ladderDetails.lad_step_size,
                        order.units,
                        ladderDetails.future_stock_to_buy,
                    );

                    await create_user_activity(
                        `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
                        order.userId,
                        orderObject.order_ladder_id,
                        {},
                        "Calculate Details",
                        2,
                        null,
                        res
                    );

                    const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
                        ladderDetails,
                        brokerOrderDetails.executedUnits,
                        currentFutureStockToBuy
                    );

                    await create_user_activity(
                        `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
                        order.userId,
                        orderObject.order_ladder_id,
                        {},
                        "Calculate Details",
                        2,
                        null,
                        res
                    );

                    const extraCashGenerated = stm.calculateExtraCashGenerated(
                        ladderDetails.lad_cash_needed,
                        cashGain,
                        cashNeededForCurrentOrder
                    );

                    await create_user_activity(
                        `Calculate extra cash generated for current order ${order.id} : ${extraCashGenerated}.`,
                        order.userId,
                        orderObject.order_ladder_id,
                        {},
                        "Calculate Details",
                        2,
                        null,
                        res
                    );

                    const { totalRealizedProfit, totalUnsoldStockCashGain } =
                        await calculateRealizedProfitAndUnsoldStocksCashGain(
                            brokerOrderDetails.executedUnits,
                            brokerOrderDetails.executedPrice,
                            orderObject.order_ladder_id,
                            extraCashGenerated,
                            res
                        );

                    await create_user_activity(
                        `Calculated totalRealizedProfit & totalUnsoldStockCashGain ${totalRealizedProfit} & ${totalUnsoldStockCashGain}.`,
                        order.userId,
                        orderObject.order_ladder_id,
                        {},
                        "Calculate Details",
                        2,
                        null,
                        res
                    );

                    await updateOrderTradesParameters(
                        orderObject.order_id,
                        brokerOrderDetails.executedUnits,
                        brokerOrderDetails.executedPrice
                    );

                    await updateOrdersTradePerformanceParameters(
                        orderObject.order_id,
                        totalRealizedProfit,
                        res
                    );
                    const orderTradeData = await updateOrdersTradeRelationParameters(
                        orderObject.order_id,
                        null,
                        orderObject.order_ladder_id,
                        null,
                        res
                    );

                    await updateOrderStatusParameters(
                        orderObject.order_id,
                        "CLOSED",
                        brokerOrderDetails.executedUnits,
                        cashGain,
                        brokerOrderDetails.executedPrice,
                        orderObject.order_lad_current_quantity,
                        orderTradeData.trade_total_units, //total trade units
                        orderTradeData.ot_order_closed_units,
                        orderTradeData.ot_trade_units,
                        res,
                        false,
                        cashNeededForCurrentOrder
                    );
                    await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
                    await updateNumberOfTradesCountOfLadder(
                        orderObject.order_ladder_id
                    );
                    await updateOrderPerformanceParameters(
                        orderObject.order_id,
                        totalRealizedProfit,
                        extraCashGenerated,
                        res
                    );

                    const previousTradeId = await findPreviousTradeId(
                        orderObject.order_ladder_id,
                        orderObject.order_user_id,
                        res
                    );

                    const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);

                    await create_user_activity(
                        `Calculate cash needed for previous order : ${cashNeededForPreviousOrder}.`,
                        order.userId,
                        orderObject.order_ladder_id,
                        {},
                        "Calculate Details",
                        2,
                        null,
                        res
                    );
                    const differenceInPrevAndCurrentcashNeededOfALadder =
                        cashNeededForCurrentOrder - cashNeededForPreviousOrder;
                    await updateLadderStatusParameters(
                        orderObject.order_ladder_id,
                        cashGain,
                        orderObject.order_execution_price,
                        orderObject.order_units,
                        true,
                        orderObject.order_open_price,
                        cashNeededForCurrentOrder,
                        res,
                        brokerOrderDetails,
                        currentFutureStockToBuy
                    );
                    await updateLadderRelationParameters(
                        orderObject.order_ladder_id,
                        previousTradeId,
                        null,
                        res
                    );

                    await updateLadderPerformanceParameters(
                        orderObject.order_ladder_id,
                        extraCashGenerated,
                        totalRealizedProfit,
                        res
                    );

                    await updateLadderCalculatedParameters(
                        orderObject.order_ladder_id,
                        totalUnsoldStockCashGain,
                        res
                    );

                    await updateOrdersTradeRelationParameters(
                        orderObject.order_id,
                        previousTradeId,
                        null,
                        null,
                        res
                    );

                    await updateLadderRecentOrderAndPrevNextParameters(
                        orderObject.order_ladder_id,
                        orderObject.order_id
                    );

                    const positionDetails = await createOrUpdatePosition(
                        cashGain,
                        brokerOrderDetails.executedUnits,
                        totalRealizedProfit,
                        extraCashGenerated,
                        orderObject,
                        totalUnsoldStockCashGain,
                        res,
                        brokerOrderDetails
                    );

                    await updateAccountPerformanceParameters(
                        orderObject,
                        totalRealizedProfit,
                        extraCashGenerated
                    );
                    const accountUpdateObj = {
                        oldLadderCashLeft: ladderDetails.lad_cash_left,
                        cashGain: cashGain,
                        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
                        ladderOldCashGain: ladderDetails.lad_cash_gain,
                    }
                    await updateAccountCalculatedValuesParameters(
                        orderObject,
                        totalUnsoldStockCashGain,
                        differenceInPrevAndCurrentcashNeededOfALadder,
                        accountUpdateObj
                    );

                    await updateTradeRelationParameters(
                        previousTradeId,
                        positionDetails.postn_id,
                        res
                    );

                    const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
                        orderObject.order_ladder_id,
                        orderObject.order_id,
                        "SELL",
                        res
                    );

                    const orderToCancel = await dd_orders.findOne({
                        where: {
                            order_ladder_id: ladderDetails.lad_id,
                            previous_ladder_order_id: orderObject.previous_ladder_order_id,
                            order_status: "OPEN",
                            order_id: { [Op.ne]: orderObject.order_id },
                            order_follow_up: { [Op.ne]: "Cash_holding_order" },
                            isDeletedOrders: false
                        },
                        raw: true,
                    });

                    if (orderToCancel) {
                        await create_user_activity(
                            `Order to cancel is ${orderToCancel.order_id}.`,
                            userId,
                            orderObject.order_ladder_id,
                            {},
                            "Calculate Details",
                            2,
                            null,
                            res
                        );
                        if (orderToCancel.broker_gtt_id) {
                            await cancelGTTRealOrder(orderToCancel);
                        } else {
                            await cancelRealOrder(orderToCancel);
                        }

                        type = `buyOrderClosed`;
                        await create_user_activity(
                            `${orderObject.order_stock_name} (${orderObject.order_exchange}) Buy Order Closed. ${orderToCancel.order_id}`,
                            order.userId,
                            orderObject.order_ladder_id,
                            jsonData,
                            type,
                            1,
                            null,
                            res
                        );
                    } else {
                        const orderList = await dd_orders.findAll({
                            where: {
                                order_ladder_id: ladderDetails.lad_id,
                                order_status: "OPEN",
                                isDeletedOrders: false,
                                order_follow_up: { [Op.ne]: "Cash_holding_order" },
                                order_id: { [Op.ne]: orderObject.order_id },
                            },
                            raw: true
                        });

                        if (orderList.length == 1) {
                            const orderToCancel = await dd_orders.findOne({
                                where: {
                                    order_ladder_id: ladderDetails.lad_id,
                                    order_status: "OPEN",
                                    isDeletedOrders: false,
                                    order_follow_up: { [Op.ne]: "Cash_holding_order" },
                                    order_id: { [Op.ne]: orderObject.order_id },
                                },
                                raw: true
                            });

                            await create_user_activity(
                                `Order to cancel is ${orderToCancel.order_id}.`,
                                userId,
                                ladderDetails.lad_id,
                                {},
                                "Calculate Details",
                                2,
                                null,
                                res
                            );

                            if (orderToCancel.broker_gtt_id) {
                                await cancelGTTRealOrder(orderToCancel);
                            } else {
                                await cancelRealOrder(orderToCancel);
                            }

                            type = `sellOrderClosed`;
                            await create_user_activity(
                                `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) Sell Order Closed. ${orderToCancel.order_id}`,
                                order.userId,
                                orderObject.order_ladder_id,
                                jsonData,
                                type,
                                1,
                                null,
                                res
                            );

                        }
                    }

                    await updateCumulativeExtraCashGenerated(
                        orderObject.order_ladder_id,
                        orderObject.order_id,
                        userId,
                        res
                    );

                    if (ladderDetails.continue_trading_after_hitting_target_price == 1) {
                        const open_price =
                            convertToCurrency(ladderDetails.lad_target_price) -
                            convertToCurrency(ladderDetails.lad_step_size);

                        const ladderQuantity = await fetchLadderQuantity(
                            orderObject.order_ladder_id
                        );
                        const ladderStepSize = await fetchLadderStepSize(
                            orderObject.order_ladder_id
                        );

                        const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
                            orderObject.order_ladder_id
                        );

                        const result = await checkWithPrice(
                            convertToCurrency(brokerOrderDetails.executedPrice),
                            ladderQuantity,
                            ladderOpenOrderDetails.sellPrice,
                            ladderOpenOrderDetails.buyPrice,
                            Math.abs(ladderOpenOrderDetails.sellQty),
                            ladderOpenOrderDetails.buyQty,
                            ladderStepSize,
                            ladderDefaultBuySellQty
                        );

                        if (result[4] == true) {
                        }
                        else {
                            const limitOrderBuyPrice = result[2];
                            const limitOrderBuyQty = result[3];
                            const lastExecutedOrder = await dd_orders.findOne({
                                attributes: ["order_id", "cumulative_executed_orders"],
                                where: {
                                    order_ladder_id: ladderDetails.lad_id,
                                    order_status: "CLOSED",
                                    isDeletedOrders: false,
                                },
                                raw: true,
                                order: [["createdAt", "DESC"]],
                            });

                            const buyOrderObject = {
                                order_type: "BUY",
                                order_status: "OPEN",
                                order_ladder_name: orderObject.order_ladder_name,
                                order_user_id: orderObject.order_user_id,
                                order_position_id: orderObject.order_position_id,
                                order_ladder_id: orderObject.order_ladder_id,
                                order_automated: 1,
                                order_open_price: limitOrderBuyPrice,
                                order_trading_mode: orderObject.order_trading_mode,
                                order_units: limitOrderBuyQty,
                                order_closed_units: 0,
                                order_cash_gain: 0,
                                order_realized_profit: 0,
                                order_exchange: orderObject.order_exchange,
                                order_ticker_id: orderObject.order_ticker_id,
                                order_stock_name: orderObject.order_stock_name,
                                previous_ladder_order_id: orderObject?.order_id || null,
                                cumulative_executed_orders:
                                    lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
                                order_settled_trade_units: 0,
                                order_unsettled_trade_units: 0,
                                order_lad_unsold_stocks_cash_gain: 0.0,
                            };

                            const buyOrderDetails = await createRealTradingOrder(
                                buyOrderObject,
                            );

                            const orderTradeObject = {
                                ot_order_type: "BUY",
                                ot_order_status: "OPEN",
                                ot_user_id: orderObject.order_user_id,
                                ot_position_id: null,
                                ot_ladder_id: orderObject.order_ladder_id,
                                ot_automated: 1,
                                ot_trade_execution_price: null,
                                ot_trading_mode: orderObject.order_trading_mode,
                                ot_trade_units: 0,
                                ot_order_units: buyOrderDetails.createOrderList[0].order_units,
                                ot_trade_order_units: buyOrderDetails.createOrderList[0].order_units,
                                ot_trade_buy_price: open_price,
                                ot_order_closed_units: 0,
                                ot_cash_gain: 0,
                                ot_realized_profit: 0,
                                ot_exchange: orderObject.order_exchange,
                            };

                            if (buyOrderDetails.createOrderList.length != 0) {
                                orderTradeObject.ot_order_id = buyOrderDetails.createOrderList[0].order_id;
                                await createOrderTrades(orderTradeObject, orderObject.order_trading_mode, res);
                            }

                            type = `Open Order`;
                            jsonData = {};
                            jsonData.buy_entry = convertToCurrency(buyOrderDetails.createOrderList[0].order_open_price);
                            jsonData.buyQuantity = convertToUnits(
                                ladderDetails.lad_default_buy_sell_quantity
                            );

                            await create_user_activity(
                                `${buyOrderObject.order_stock_name} (${buyOrderObject.order_exchange}) Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
                                buyOrderObject.order_user_id,
                                buyOrderObject.order_ladder_id,
                                jsonData,
                                type,
                                1,
                                null,
                                res
                            );
                        }

                    } else {
                        const lad_inactivate_time = new Date();
                        await dd_ladders_implementation.update(
                            { lad_status: "INACTIVE", lad_inactivate_time: lad_inactivate_time, },
                            { where: { lad_id: orderObject.order_ladder_id } }
                        );
                    }
                }


            }
        }

        const openOrderList = await fetchUserNormalOpenOrder(orderObject.order_user_id, "REAL");
        if (openOrderList.length == 0) {
            closeWebSocketConnection(orderObject.order_user_id);
        }

    } catch (error) {
        throw error;
    }
    finally {
        await removeOrderProcessState(orderObject);
    }
}

const handlePartialFilledOrder = async (orderObject, ladderDetails, response, userId) => {
    try {
        console.log("orderObject__handlePartialFilledOrder", orderObject);
        const orderUnits = convertToUnits(orderObject.order_units);
        if (orderObject && orderObject.order_user_id == userId) {// order already exist
            const totalOfFilledAndUnfilledShares = convertToUnits(response?.orderData?.filledshares) + convertToUnits(response?.orderData?.unfilledshares)
            const alreadyFilledShares = Math.abs(orderUnits) - totalOfFilledAndUnfilledShares;
            const closeUnits = alreadyFilledShares + convertToUnits(response?.orderData?.filledshares);
            const unfilledUnits = Math.abs(orderUnits) - Math.abs(closeUnits);

            const ladderStepSize = convertToCurrency(ladderDetails.lad_step_size);
            const ladderOrderSize = convertToCurrency(ladderDetails.lad_default_buy_sell_quantity);
            if (orderObject && orderObject.order_user_id == userId && Math.abs(orderUnits) !== unfilledUnits) {
                // check order type e.g sell order
                if (orderObject.order_type == "SELL") {
                    // check corresponding order if it's unit equal to order size then cancel buy order and create order at sellOrder price - stepsize
                    const correspondingBuyOrder = await dd_orders.findOne({
                        where: {
                            order_type: "BUY",
                            order_status: "OPEN",
                            order_ladder_id: orderObject.order_ladder_id,
                            isDeletedOrders: false,
                            previous_ladder_order_id: orderObject.previous_ladder_order_id,
                            order_follow_up: "Buy&Sell"
                        },
                        raw: true
                    });

                    console.log("correspondingBuyOrder", correspondingBuyOrder);

                    if (correspondingBuyOrder) {
                        if (Math.abs(convertToUnits(correspondingBuyOrder.order_units)) >= convertToUnits(ladderOrderSize)) {
                            try {
                                if (correspondingBuyOrder.broker_gtt_id) {
                                    await cancelGTTRealOrder(correspondingBuyOrder);
                                } else {
                                    await cancelRealOrder(correspondingBuyOrder);
                                }

                                const buyOrderObject = {
                                    order_type: "BUY",
                                    order_status: "OPEN",
                                    order_ladder_name: correspondingBuyOrder.order_ladder_name,
                                    order_user_id: correspondingBuyOrder.order_user_id,
                                    order_position_id: correspondingBuyOrder.order_position_id,
                                    order_ladder_id: correspondingBuyOrder.order_ladder_id,
                                    order_automated: 1,
                                    order_open_price: convertToCurrency(correspondingBuyOrder.order_open_price) + ladderStepSize,
                                    order_trading_mode: correspondingBuyOrder.order_trading_mode,
                                    order_units: convertToUnits(closeUnits),
                                    order_closed_units: correspondingBuyOrder.order_closed_units,
                                    order_cash_gain: 0,
                                    order_realized_profit: 0,
                                    order_exchange: correspondingBuyOrder.order_exchange,
                                    order_ticker_id: correspondingBuyOrder.order_ticker_id,
                                    order_stock_name: correspondingBuyOrder.order_stock_name,
                                    previous_ladder_order_id: correspondingBuyOrder.previous_ladder_order_id,
                                    cumulative_executed_orders:
                                        correspondingBuyOrder?.cumulative_executed_orders + 1 || 0,
                                    order_settled_trade_units: 0,
                                    order_unsettled_trade_units: 0,
                                    order_lad_unsold_stocks_cash_gain: 0.0,
                                };

                                const createOrderList = await createRealTradingOrder(buyOrderObject);
                                const previousTrade = await dd_trades.findOne({
                                    attributes: ["trade_id"],
                                    where: {
                                        trade_user_id: correspondingBuyOrder.order_user_id,
                                        trade_ladder_id: ladderDetails.lad_id,
                                        trade_status: "UNSETTLED",
                                        trade_type: "BUY",
                                    },
                                    raw: true,
                                    order: [["trade_id", "DESC"]],
                                });

                                await createBuyOrderTradeRelation(
                                    createOrderList,
                                    ladderDetails,
                                    previousTrade.trade_id,
                                );

                                // after this modify sell order close units in database
                                await dd_orders.update(
                                    { order_closed_units: -convertToUnits(closeUnits) },
                                    { where: { order_id: orderObject.order_id } }
                                )
                            } catch (error) {
                                console.log("error in handlePartialFilledOrder", error);
                            }
                        }
                        else if (Math.abs(convertToUnits(correspondingBuyOrder.order_units)) < convertToUnits(ladderOrderSize)) {
                            try {
                                // modify buy order
                                const user = { broker: "AngelOne", userId: correspondingBuyOrder.order_user_id };
                                const tradingService = await TradingService.create(user);
                                correspondingBuyOrder.order_units = closeUnits;

                                let modifyResponse = {};
                                if (correspondingBuyOrder.broker_gtt_id) {
                                    modifyResponse = await tradingService.modifyGttOrder(correspondingBuyOrder);
                                } else {
                                    modifyResponse = await tradingService.modifyOrder(correspondingBuyOrder);
                                }

                                if (modifyResponse?.status == true) {
                                    await dd_orders.update(
                                        { order_units: closeUnits },
                                        { where: { order_id: correspondingBuyOrder.order_id } }
                                    )
                                }

                                // update order trades
                                const updateOrderTradeObject = {
                                    ot_order_units: closeUnits,
                                    ot_trade_order_units: closeUnits,
                                }

                                await updateBuyOrderTradeRelation(
                                    updateOrderTradeObject,
                                    correspondingBuyOrder
                                );

                                // after this modify sell order close units in database
                                await dd_orders.update(
                                    { order_closed_units: -convertToUnits(closeUnits) },
                                    { where: { order_id: orderObject.order_id } }
                                )
                            } catch (error) {
                                console.log("error in handle handlePartialFilledOrder", error);
                            }
                        }
                    }
                }
                else if (orderObject.order_type == "BUY") {
                    const correspondingSellOrder = await dd_orders.findOne({
                        where: {
                            order_type: "SELL",
                            order_status: "OPEN",
                            order_ladder_id: orderObject.order_ladder_id,
                            isDeletedOrders: false,
                            previous_ladder_order_id: orderObject.previous_ladder_order_id,
                            order_follow_up: "Buy&Sell"
                        },
                        raw: true
                    });

                    if (correspondingSellOrder) {
                        if (Math.abs(convertToUnits(correspondingSellOrder.order_units)) >= convertToUnits(ladderOrderSize)) {
                            try {
                                if (correspondingSellOrder.broker_gtt_id) {
                                    await cancelGTTRealOrder(correspondingSellOrder);
                                } else {
                                    await cancelRealOrder(correspondingSellOrder);
                                }

                                const sellOrderObject = {
                                    order_type: "SELL",
                                    order_status: "OPEN",
                                    order_ladder_name: correspondingSellOrder.order_ladder_name,
                                    order_user_id: correspondingSellOrder.order_user_id,
                                    order_position_id: correspondingSellOrder.order_position_id,
                                    order_ladder_id: correspondingSellOrder.order_ladder_id,
                                    order_automated: 1,
                                    order_open_price: convertToCurrency(correspondingSellOrder.order_open_price) - ladderStepSize,
                                    order_trading_mode: correspondingSellOrder.order_trading_mode,
                                    order_units: -convertToUnits(closeUnits),
                                    order_closed_units: correspondingSellOrder.order_closed_units,
                                    order_cash_gain: 0,
                                    order_realized_profit: 0,
                                    order_exchange: correspondingSellOrder.order_exchange,
                                    order_ticker_id: correspondingSellOrder.order_ticker_id,
                                    order_stock_name: correspondingSellOrder.order_stock_name,
                                    previous_ladder_order_id: correspondingSellOrder.previous_ladder_order_id,
                                    cumulative_executed_orders:
                                        correspondingSellOrder?.cumulative_executed_orders + 1 || 0,
                                    order_settled_trade_units: 0,
                                    order_unsettled_trade_units: 0,
                                    order_lad_unsold_stocks_cash_gain: 0.0,
                                };

                                const createOrderList = await createRealTradingOrder(sellOrderObject);
                                const previousTrade = await dd_trades.findOne({
                                    attributes: ["trade_id"],
                                    where: {
                                        trade_user_id: correspondingSellOrder.order_user_id,
                                        trade_ladder_id: ladderDetails.lad_id,
                                        trade_status: "UNSETTLED",
                                        trade_type: "BUY",
                                    },
                                    raw: true,
                                    order: [["trade_id", "DESC"]],
                                });

                                await createSellOrderTradeRelation(
                                    createOrderList,
                                    ladderDetails,
                                    previousTrade.trade_id,
                                );

                                // after this modify buy order close units in database
                                await dd_orders.update(
                                    { order_closed_units: convertToUnits(closeUnits) },
                                    { where: { order_id: orderObject.order_id } }
                                )
                            } catch (error) {
                                console.log("error in handlePartialFilledOrder", error);
                            }
                        } else if (Math.abs(convertToUnits(correspondingSellOrder.order_units)) < convertToUnits(ladderOrderSize)) {
                            try {
                                const user = { broker: "AngelOne", userId: correspondingSellOrder.order_user_id };
                                const tradingService = await TradingService.create(user);
                                correspondingSellOrder.order_units = -closeUnits;

                                let modifyResponse = {};
                                if (correspondingSellOrder.broker_gtt_id) {
                                    modifyResponse = await tradingService.modifyGttOrder(correspondingSellOrder);
                                } else {
                                    modifyResponse = await tradingService.modifyOrder(correspondingSellOrder);
                                }

                                if (modifyResponse?.status == true) {
                                    await dd_orders.update(
                                        { order_units: -closeUnits },
                                        { where: { order_id: correspondingSellOrder.order_id } }
                                    )
                                }

                                await updateSellOrderTradeRelation(
                                    correspondingSellOrder,
                                    ladderDetails
                                );

                                // after this modify buy order close units in database
                                await dd_orders.update(
                                    { order_closed_units: convertToUnits(closeUnits) },
                                    { where: { order_id: orderObject.order_id } }
                                )
                            } catch (error) {
                                console.log("error in handle handlePartialFilledOrder", error);
                            }
                        }
                    }
                }
            }
        }
    } catch (error) {
        await create_user_activity(
            `Error occurred for user: ${userId}`,
            userId,
            null,
            { error: error.message },
            "Logging Bugs",
            4,
            null
        );
    }

}

const handleCancelOrdersByBroker = async (orderObject) => {
    try {
        await dd_orders.update(
            { order_status: "CANCELED", order_cancelled_by_broker: "YES", },
            { where: { broker_uid: orderObject.broker_uid } }
        )
    } catch (error) {
        console.log("error in handleCancelOrdersByBroker", error)
    }

}

const recreateRealTradingOrder = async () => {
    try {
        const cronObj = { message: "cronSchedulerToPlaceOrder" }
        const createdCron = await dd_cron_logger.create(cronObj)

        const cancelled_order = await fetchAllPreviousOrderCancelledByBroker();
        const sortedOrder = []
        for (const ticker_id in cancelled_order) {
            const stock = await dd_stock.findOne({ where: { ticker_id: ticker_id }, raw: true })
            const tickerDetails = { tickerId: ticker_id, ticker: stock.ticker_name, exchange: stock.ticker_exchange }
            const currentPrice = await getLatestStockPrice(tickerDetails);

            cancelled_order[ticker_id] = cancelled_order[ticker_id].sort((a, b) => {
                const diffA = Math.abs(a.order_open_price - currentPrice);
                const diffB = Math.abs(b.order_open_price - currentPrice);
                return diffB - diffA;
            });
            sortedOrder.push(...cancelled_order[ticker_id]);
        }
        await processOrders(sortedOrder, createRealTradingOrder);

    } catch (error) {
        console.log("Error in recreateRealTradingOrder: ", error);
        throw error;
    }
};

const handleAmoOrderIdConversionToRegularOrderId = async () => {
    try {
        const real_trading_users = await dd_broker.findAll({
            where: { broker_name: "ANGELONE" },
            attributes: ["reg_id"],
            raw: true
        });

        for (const user of real_trading_users) {
            try {
                const orderList = await dd_orders.findAll({
                    where: {
                        order_user_id: user.reg_id,
                        order_status: "OPEN",
                        isDeletedOrders: false,
                        order_follow_up: { [Op.ne]: "Cash_holding_order" },
                        broker_gtt_id: null,
                    },
                    raw: true
                });

                const orderListMap = {};
                for (const order of orderList) {
                    orderListMap[order.broker_uid] = order;
                }

                if (orderList.length > 0) {
                    const api_order_book_details = await angelOneOrderBookMethod(user.reg_id);
                    if (api_order_book_details?.status === true && Array.isArray(api_order_book_details?.data)) {
                        for (const order of api_order_book_details.data) {
                            if (order?.uniqueorderid && orderListMap[order?.uniqueorderid]) {
                                const dbOrder = orderListMap[order?.uniqueorderid];
                                if (dbOrder.broker_uid == order?.uniqueorderid && dbOrder.broker_order_id !== order.orderid) {
                                    console.log("here is the order", dbOrder);

                                    await dd_orders.update(
                                        { broker_order_id: order.orderid },
                                        { where: { order_id: dbOrder.order_id } }
                                    )
                                }
                            }
                        }
                    }
                }


            } catch (error) {
                console.warn(`error for user ${user.reg_id} in handleAmoOrderIdConversionToRegularOrderId`, error);
            }

        }
    } catch (error) {
        console.warn(`error in handleAmoOrderIdConversionToRegularOrderId`, error);

    }

}


const initializeSocketsForOpenOrdersAndPriceForCircuitLimit = async () => {
    try {
        const user = { broker: "AngelOne", userId: null };
        const traTradingService = await TradingService.create(user);
        await traTradingService.startAngelOneSocketPrice()
        const userIds = await getUserIdsWithOpenOrders();
        if (userIds.length > 0) {
            for (const user_id of userIds) {
                try {
                    const user = { userId: user_id };
                    const traTradingService = await TradingService.create(user);
                    await traTradingService.webSocketOrderStatus(user_id);
                } catch (error) {
                    await create_user_activity(
                        `Error occurred for user: ${user_id}`,
                        user_id,
                        null,
                        { error: error.message },
                        "Logging Bugs",
                        4,
                        null
                    );
                    console.log("error in initializeSocketsForOpenOrders", error);
                }
            }

        }
    } catch (error) {
        console.log("error in initializeSocketsForOpenOrders", error);
    }
}

const handleExecutedOrdersOnRestart = async (user_id) => {
    try {
        if (user_id) {
            try {
                const user = { userId: user_id };
                const traTradingService = await TradingService.create(user);
                const order_book_details = await traTradingService.getOrderBook(user_id);
                console.log("order_book_details", order_book_details);

                const db_open_order = await fetchUserNormalOpenOrder(user_id, "REAL");

                const order_book_set = new Set();

                if (order_book_details?.data) {
                    for (const order of order_book_details.data) {
                        if (order.status == "complete" || order.orderstatus == "complete") {
                            order_book_set.add(order.uniqueorderid);
                        }
                    }
                }

                if (order_book_set.size > 0) {
                    for (const order of db_open_order) {
                        if (order_book_set.has(order.broker_uid)) {
                            try {
                                const ladderDetails = await fetchLadderDetails(order?.order_ladder_id);
                                await handleCompletedOrder(order, ladderDetails, "ExecutedOrdersOnRestart", user_id);
                            } catch (error) {
                                console.log("error in handleExecutedOrdersOnRestart", error);
                            }
                        }
                    }
                }
            } catch (userError) {
                console.error(`err:`, userError);
            }
        }
    } catch (error) {
        console.log("error in handleExecutedOrdersOnRestart", error);
        // throw error;
    }
}

const verifyRangeOfStock = async () => {
    try {
        console.log("In verifyRangeOfStock")
        const stockList = ["YESBANK", "SUZLON", "PRAKASHSTL", "TCS", "NDL", "WIPRO", "COALINDIA", "TATVA", "UCOBANK"]
        const stockDetails = await dd_ticker_list.findAll({ where: { ticker: stockList }, raw: true });

        for (const ticker_details of stockDetails) {
            const orderObject = {
                order_type: "BUY",
                order_units: 1,
                order_stock_name: ticker_details.ticker,
                order_exchange: ticker_details.ticker_exchange,
                order_user_id: 4121,
                order_open_price: 0.1
            }

            try {
                await angelOnePlaceOrder(createAngelOnePlaceOrderObject(orderObject));
            } catch (error) {
                console.log("error____", error);
            }
        }

    } catch (error) {
        console.log("error in verifyOrderCancelledByBroker", error);
    }
}

const startAngelOneSocketPrice = async () => {
    try {
        const smart_api = new SmartAPI({ api_key: "ud748TlJ" });
        const token = TOTP.generate("ZCJCXYUV64KRGCO7FK6SQOOM3E");
        let sessionData = await smart_api
            .generateSession("S60810286", "2244", `${token.otp}`)
            .catch((err) => {
                console.error("Session generation error:", err);
                return null;
            });
        // const token = TOTP.generate("MT2NLR3RCXXUHSLTIQGCO7BM34");
        // let sessionData = await smart_api
        //     .generateSession("AAAA921645", "0786", `${token.otp}`)
        //     .catch((err) => {
        //         console.error("Session generation error:", err);
        //         return null;
        //     });

        while (!sessionData?.data) {
            sessionData = await smart_api
                .generateSession("S60810286", "2244", `${token.otp}`)
                .catch((err) => {
                    console.error("Session generation error:", err);
                    return null;
                });
        }

        if (sessionData) {
            const { jwtToken, feedToken } = sessionData.data;
            const user = { broker: "AngelOne", userId: null }
            const traTradingService = await TradingService.create(user);
            await traTradingService.restartWebSocket2POINT0(jwtToken, feedToken);
        }
    } catch (error) {
        console.log("error in startAngelOneSocketPrice", error);

    }
}

const executeOrderReconciliation = async () => {
    try {
        const brokerList = await dd_broker.findAll({
            where: {
                auth_status: "authorized",
                broker_status: "ACTIVE"
            },
            raw: true
        });

        for (const broker of brokerList) {
            try {
                const userId = broker.reg_id;
                console.log("In executeOrderReconciliation");
                const user = { broker: "AngelOne", userId: userId };
                const traTradingService = await TradingService.create(user);
                const orderBook = await traTradingService.getOrderBook();

                const startOfToday = moment().startOf('day').utc().toDate();
                const endOfToday = moment().endOf('day').utc().toDate();

                const orderList = await dd_orders.findAll({
                    where: {
                        order_user_id: userId,
                        isDeletedOrders: false,
                        order_follow_up: { [Op.ne]: "Cash_holding_order" },
                        createdAt: {
                            [Op.between]: [startOfToday, endOfToday],
                        },
                    },
                    raw: true,
                });

                const orderListMap = {};
                for (const order of orderList) {
                    orderListMap[order.broker_uid] = order;
                }

                const additionalOrderInAngelOneBrokerApp = {}
                const synchronizedOrdersInAngelOneBrokerApp = {}
                if (orderBook.status == true && Array.isArray(orderBook?.data)) {
                    for (const order of orderBook.data) {
                        if (order?.uniqueorderid) {
                            if (!orderListMap[order?.uniqueorderid]) {
                                additionalOrderInAngelOneBrokerApp[order.uniqueorderid] = order;
                            }
                            else {
                                synchronizedOrdersInAngelOneBrokerApp[order.uniqueorderid] = order;
                            }
                        }
                    }
                }

                if (orderBook.status == true && Array.isArray(orderBook?.data)) {
                    for (const order of orderBook.data) {
                        if (order?.uniqueorderid) {
                            if (!orderListMap[order?.uniqueorderid]) {
                                if (order.orderstatus == "complete") {
                                    const executedOrder = getSameOrderFromDb(order, orderList);
                                    const orderObject = {
                                        order_type: executedOrder.order_type,
                                        order_status: "OPEN",
                                        order_user_id: executedOrder.order_user_id,
                                        order_position_id: executedOrder.order_position_id,
                                        order_ladder_id: executedOrder.order_ladder_id,
                                        order_automated: executedOrder.order_automated,
                                        order_trading_mode: executedOrder.order_trading_mode,
                                        order_units: executedOrder.order_units,
                                        order_cash_gain: executedOrder.order_cash_gain,
                                        order_ladder_name: executedOrder.order_ladder_name,
                                        order_open_price: executedOrder.order_open_price,
                                        order_closed_units: 0,
                                        order_realized_profit: 0,
                                        order_exchange: executedOrder.order_exchange,
                                        order_ticker_id: executedOrder.order_ticker_id,
                                        order_stock_name: executedOrder.order_stock_name,
                                        order_follow_up: executedOrder.order_follow_up,
                                        previous_ladder_order_id: executedOrder.previous_ladder_order_id,
                                        cumulative_executed_orders:
                                            executedOrder?.cumulative_executed_orders,
                                        order_settled_trade_units: 0,
                                        order_unsettled_trade_units: 0,
                                        order_lad_unsold_stocks_cash_gain: 0.0,
                                    };

                                    const ladderDetails = await dd_ladders_implementation.findByPk(executedOrder.order_ladder_id);

                                    const previousTradeId = await findPreviousTradeId(
                                        ladderDetails.lad_id,
                                        ladderDetails.lad_user_id,
                                    );

                                    const orderDetails = await createRealTradingOrder(orderObject);

                                    if (orderObject.order_type == "SELL") {
                                        await createSellOrderTradeRelation(
                                            orderDetails,
                                            ladderDetails,
                                            previousTradeId,
                                        );
                                    } else {
                                        await createBuyOrderTradeRelation(
                                            orderDetails,
                                            ladderDetails,
                                            previousTradeId,
                                        );
                                    }

                                    console.log("executedOrder", executedOrder);
                                }
                            }
                            else {
                                // synchronizedOrdersInAngelOneBrokerApp[order.uniqueorderid] = order;
                            }

                        }
                    }
                }
            } catch (error) {
                console.log(`error in executeOrderReconciliation ${userId}`, error);
            }
        }

    } catch (error) {
        console.log("error in executeOrderReconciliation", error);

    }

}

const cancelOpenOrderWhichIsNotPlacedByKoshApp = async (userId) => {
    try {
        const user = { broker: "AngelOne", userId: userId };
        const traTradingService = await TradingService.create(user);
        const orderBook = await traTradingService.getOrderBook();
        const startOfYesterday = moment.tz("Asia/Kolkata").subtract(1, "day").startOf("day").utc().toDate();
        const now = moment.tz("Asia/Kolkata").utc().toDate();
        const orderList = await dd_orders.findAll({
            where: {
                order_status: {
                    [Op.notIn]: ["Cash_holding_order", "CANCELLED_BY_BROKER"],
                },
                order_user_id: userId,
                isDeletedOrders: false,
                createdAt: {
                    [Op.between]: [startOfYesterday, now],
                },
            },
            raw: true
        });

        const orderListMap = {};
        const symbolExchangeMap = {};
        for (const order of orderList) {
            orderListMap[order.broker_uid] = order;
            symbolExchangeMap[`${order.order_stock_name}-${order.order_exchange}`] = true
        }

        if (orderBook.status == true && Array.isArray(orderBook?.data)) {
            for (const order of orderBook.data) {
                if (order?.uniqueorderid) {
                    if (!orderListMap[order?.uniqueorderid]) {
                        const symbol = order.tradingsymbol.split("-")[0];
                        const exchange = order.exchange;

                        if (symbolExchangeMap[`${symbol}-${exchange}`] && (order?.status == "open" || order?.orderstatus == "open")) {
                            const orderToCancel = { broker_order_id: order.orderid };
                            await traTradingService.cancelOrder(orderToCancel);
                        }
                    }
                }
            }
        }
    } catch (error) {
        console.log(`Error in cancelOpenOrderWhichIsNotPlacedByKoshApp for userId:${userId}`, error);
    }
}

const verifyUserCsdl_Nsdl = async () => {
    try {
        const brokerDetails = await dd_broker.findAll({
            where: { auth_status: { [Op.ne]: "authorized" } },
            raw: true
        });

        for (const broker of brokerDetails) {
            const userId = broker.reg_id;
            try {
                const fetchActiveLadder = await fetchOnlyActiveLadder(userId);
                let activeLadder = {}
                if (fetchActiveLadder.length > 0) {
                    activeLadder = fetchActiveLadder[0];
                }
                if (activeLadder) {
                    await validateUserCsdl_nsdl(activeLadder, broker);
                }
            } catch (error) {
                await create_user_activity(
                    `Error occur which cancelling csdl-nsdl order: ${userId}`,
                    userId,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null
                );
            }

        }

    } catch (error) {
        console.log("Error occurred in verifyUserCsdl_Nsdl", error);
    }

}

const fetchOnlyActiveLadder = async (userId) => {
    const fetchActiveLadder = await dd_ladders_implementation.findAll({
        where: {
            lad_user_id: userId,
            lad_status: "ACTIVE",
            isDeleteLadImp: false,
            lad_trading_mode: "REAL",
            lad_initial_buy_executed: true,
            lad_deleted: false,
            lad_current_quantity: { [Op.gt]: 0 },
            lad_current_status: "CURRENT",
        },
        raw: true
    });

    return fetchActiveLadder;
}

const validateUserCsdl_nsdl = async (ladder, broker) => {
    try {
        const userId = ladder.lad_user_id;
        const user = { userId: userId };

        if (broker?.auth_status === "authorized") {
            console.log("Broker already authorized csdl-nsdl");
            return;
        }

        if (broker?.auth_status === "in-process" || broker?.auth_status === "not_authorized") {
            const traTradingService = await TradingService.create(user);

            await dd_broker.update(
                { auth_status: "in-process" },
                { where: { reg_id: userId, broker_name: broker.broker_name } }
            );

            const ticker_id = ladder.lad_ticker_id;
            let ltp_data = null;
            try { ltp_data = await traTradingService.getMarketData(ticker_id) } catch (error) { throw error; }

            const exchange = ladder.lad_exchange;
            const stock = ladder.lad_ticker;
            const sellOrderObject = {
                order_type: "SELL",
                order_status: "OPEN",
                order_ladder_name: "",
                order_user_id: userId,
                order_position_id: null,
                order_ladder_id: null,
                order_automated: 1,
                order_open_price: ltp_data.upperCircuit,
                order_trading_mode: "REAL",
                order_units: -1,
                order_closed_units: 0,
                order_cash_gain: 0,
                order_realized_profit: 0,
                order_exchange: exchange,
                order_ticker_id: ticker_id,
                order_stock_name: stock,
                order_lad_unsold_stocks_cash_gain: "0",
                isDeletedOrders: false,
            };

            let orderDetails = await createRealTradingOrder(sellOrderObject, {
                productType: "INTRADAY",
            });

            const orderDetailsRes = await traTradingService.getOrderDetails(orderDetails.createOrderList[0]);

            console.log("orderDetailsRes", orderDetailsRes)
            if (
                orderDetailsRes?.status === "open" ||
                orderDetailsRes?.orderstatus === "open"
            ) {
                await dd_broker.update(
                    { auth_status: "authorized" },
                    { where: { reg_id: userId, broker_name: broker.broker_name }, raw: true }
                );

                if (orderDetails?.createOrderList.length > 0) {
                    try {
                        await cancelRealOrder(orderDetails.createOrderList[0]);
                    } catch (error) {
                        await create_user_activity(
                            `Error occur which cancelling csdl-nsdl order: ${userId}`,
                            userId,
                            null,
                            { error: error.message },
                            "Logging Bugs",
                            4,
                            null
                        );
                    }
                }

                await create_user_activity(
                    `${broker.broker_name} broker csdl-nsdl authorized successfully.`,
                    userId,
                    null,
                    {},
                    "Calculate Details",
                    2,
                    null
                );

            } else {
                await dd_broker.update(
                    { auth_status: "not_authorized" },
                    { where: { reg_id: userId, broker_name: broker.broker_name }, raw: true }
                );

                await create_user_activity(
                    `${broker.broker_name} broker csdl-nsdl not authorized.`,
                    userId,
                    null,
                    {},
                    "Calculate Details",
                    2,
                    null
                );
            }
        }
    } catch (error) {
        throw error;
    }
}

const getLadderWhoseOrderNotCreatedInOrderCreationTime = async () => {
    const ladderList = await dd_ladders_implementation.findAll({
        where: {
            lad_status: "ACTIVE",
            isDeleteLadImp: false,
            lad_trading_mode: "REAL",
            lad_initial_buy_executed: false,
            lad_deleted: false,
            lad_current_quantity: 0,
            lad_current_status: "CURRENT",
        },
        raw: true
    });

    const filterLadderList = [];
    for (const ladder of ladderList) {
        const isInitialOrderExist = await dd_orders.findOne({
            where: {
                order_ladder_id: ladder.lad_id,
                order_follow_up: { [Op.ne]: "Cash_holding_order" },
                isDeletedOrders: false,
            },
            raw: true
        });

        const isValidOrder =
            isInitialOrderExist &&
            (
                isInitialOrderExist.order_status === "OPEN" ||
                isInitialOrderExist.order_status === "CLOSED" ||
                (
                    isInitialOrderExist.order_status === "CANCELED" &&
                    isInitialOrderExist.order_cancelled_by_broker === "YES"
                )
            );

        if (!isInitialOrderExist || !isValidOrder) {
            filterLadderList.push(ladder);
        }

    }

    return filterLadderList;
}

const recreateInitialOrderWhichIsNotCreatedInOrderCreationTime = async () => {
    const ladderList = await getLadderWhoseOrderNotCreatedInOrderCreationTime();
    for (const ladder of ladderList) {
        const userId = ladder.lad_user_id;
        try {
            const openOrder = await dd_orders.findOne({
                attributes: ["order_id"],
                where: {
                    order_type: "BUY",
                    order_status: "OPEN",
                    isDeletedOrders: false,
                    order_ladder_id: ladder.lad_id,
                    order_follow_up: { [Op.ne]: "Cash_holding_order" }
                },
                raw: true
            });

            if (openOrder) { // to make sure that if any initial fomo order exist
                continue;
            }

            const orderObject = {
                order_type: "BUY",
                order_status: "OPEN",
                order_ladder_name: ladder.lad_name,
                order_user_id: ladder.lad_user_id,
                order_position_id: null,
                order_ladder_id: ladder.lad_id,
                order_automated: 1,
                order_open_price: ladder.lad_initial_buy_price,
                order_trading_mode: ladder.lad_trading_mode,
                order_units: ladder.lad_initial_buy_quantity,
                order_closed_units: 0,
                order_cash_gain: 0,
                order_realized_profit: 0,
                order_exchange: ladder.lad_exchange,
                order_ticker_id: ladder.lad_ticker_id,
                order_stock_name: ladder.lad_ticker,
                isDeletedOrders: false,
                cumulative_executed_orders: 0,
                order_settled_trade_units: 0,
                order_unsettled_trade_units: 0,
                order_lad_unsold_stocks_cash_gain: 0.0,
            };

            const orderTradeObject = {
                ot_order_type: "BUY",
                ot_order_status: "OPEN",
                ot_user_id: ladder.lad_user_id,
                ot_position_id: null,
                ot_ladder_id: ladder.lad_id,
                ot_automated: 1,
                ot_trade_execution_price: null,
                ot_trading_mode: ladder.lad_trading_mode,
                ot_trade_units: 0,
                ot_order_units: ladder.lad_initial_buy_quantity,
                ot_trade_order_units: ladder.lad_initial_buy_quantity,
                ot_trade_buy_price: ladder.lad_initial_buy_price,
                ot_order_closed_units: 0,
                ot_cash_gain: 0,
                ot_realized_profit: 0,
                ot_exchange: ladder.lad_exchange,
            };

            let orderDetails = [];
            const options = { isInitialBuy: true }
            orderDetails = await createRealTradingOrder(orderObject, options);

            if (orderDetails.createOrderList.length != 0) {
                orderTradeObject.ot_order_id = orderDetails.createOrderList[0].order_id;
                //create entry in orders-trades tabel
                await createOrderTrades(orderTradeObject, ladder.lad_trading_mode);
            }
        } catch (error) {
            await create_user_activity(
                `Error occurred for user in recreateInitialOrderWhichIsNotCreatedInOrderCreationTime: ${userId}`,
                userId,
                null,
                { error: error.message },
                "Logging Bugs",
                4,
                null
            );
        }
    }
}
const recreatePremarketOrder = async () => {
    try {
        const premarketOrderList = await dd_premarket_orders.findAll({ where: { isCreated: false }, raw: true });
        for (const order of premarketOrderList) {
            const userId = order.order_user_id;
            try {
                const orderObject = order.orderInfo;
                const options = order?.options || {};
                delete orderObject.options;

                const ladderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true });
                let previousTradeId = null;
                if (ladderDetails) {
                    const previousTrade = await dd_trades.findOne({
                        where: {
                            trade_user_id: orderObject.order_user_id,
                            trade_ladder_id: ladderDetails.lad_id,
                            trade_status: "UNSETTLED",
                            trade_type: "BUY",
                        },
                        raw: true,
                        order: [["trade_id", "DESC"]],
                    });

                    previousTradeId = previousTrade?.trade_id || null;
                }

                const orderDetails = await createRealTradingOrder(orderObject, options);

                if (orderDetails?.createOrderList?.length > 0) {
                    const checkOrderTrade = await dd_orders_trades.findOne({
                        where: {
                            ot_order_id: orderDetails?.createOrderList[0].order_id,
                        }
                    });
                    if (!checkOrderTrade) {
                        console.log("In creating orderTrade");
                        if (orderObject.order_type == "BUY") {
                            console.log("IN buy order trade relation");
                            if (ladderDetails.lad_initial_buy_executed) {
                                await createBuyOrderTradeRelation(orderDetails, ladderDetails, previousTradeId);
                            } else {
                                const { createOrderTradeObjectForInitialBuyOrder } = require("../../ladder/ladderMethods");
                                const orderTradeObject = createOrderTradeObjectForInitialBuyOrder(ladderDetails);
                                if (orderDetails.createOrderList.length > 0) {
                                    orderTradeObject.ot_order_id = orderDetails.createOrderList[0].order_id;
                                    await createOrderTrades(orderTradeObject, ladderDetails.lad_trading_mode, "");
                                }
                            }
                        } else {
                            await createSellOrderTradeRelation(orderDetails, ladderDetails, previousTradeId);
                        }
                    }
                }

                // Mark order as created
                await dd_premarket_orders.update(
                    { isCreated: true },
                    { where: { id: order.id } }
                );
            } catch (error) {
                try {
                    await dd_premarket_orders.update(
                        { isCreated: true },
                        { where: { id: order.id } }
                    );
                    await create_user_activity(
                        `Error occurred for user in recreatePremarketOrder: ${userId}`,
                        userId,
                        null,
                        { error: error.message },
                        "Logging Bugs",
                        4,
                        null
                    );
                } catch (error) {
                    console.log("error in catch black", error.message);
                    
                }
            }
        }
    } catch (error) {
        console.log("Error happened in recreatePremarketOrder", error?.message);

    }
}


module.exports = {
    angelOneWebsocketOrderStatus,
    handleCompletedOrder,
    createRealTradingOrder,
    recreateRealTradingOrder,
    handleCancelOrdersByBroker,
    closeWebSocketConnection,
    handleExecutedOrdersOnRestart,
    initializeSocketsForOpenOrdersAndPriceForCircuitLimit,
    verifyRangeOfStock,
    startAngelOneSocketPrice,
    handleAmoOrderIdConversionToRegularOrderId,
    executeOrderReconciliation,
    cancelOpenOrderWhichIsNotPlacedByKoshApp,
    sendOrderNotification,
    executeOrderForRealTrading,
    cleanupUser,
    scheduleReconnect,
    verifyUserCsdl_Nsdl,
    recreateInitialOrderWhichIsNotCreatedInOrderCreationTime,
    recreatePremarketOrder
}