const { WebSocket } = require("ws");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { TOTP } = require("totp-generator");
const { BadRequestError, InternalServerError, SessionRequestError } = require("../../errorhandler/responseHandler");
const { dd_orders } = require("../../../models/order/orderModel");
const { updateOrderStatusParameters, updateNumberOfTradesCountOfLadder, updateOrderPerformanceParameters, updateLadderRecentOrderAndPrevNextParameters, updateCumulativeExtraCashGenerated, handleLimitOrders, fetchAllOpenOrderOfByLadId, handleExecutionOfReduceTradeOrder, handleExecutionOfReplicateTradeOrder, executePartialNoFollowUpOrderForRealTrading, executeClosePositionSellOrderForRealTrading, executeDeleteLadderSellOrderForRealTrading, cancelRealOrder, cancelGTTRealOrder, createBuyOrderTradeRelation,
    // cancelPartialExecutedOrderForRealTrading
} = require("../../order/orderMethods");
const { dd_ladders_implementation } = require("../../../models/ladder/ladderModels");
const { createAngelOnePlaceOrderObject, angelOnePlaceOrder, verifyOrderBookOfUser, angelOneOrderBookMethod, getAngelOneLTPData } = require("../../brokerApis/angelOneApis/angelOneMethods");
const { realTradingBroker } = require("../../broker/brokerMethods");
const { scheduleCronJob } = require("../../cronScheduler/cronMethods");
const { convertToCurrency, convertToUnits } = require("../../reuse/conversion");
const { create_user_activity } = require("../../activity/activityMethods");
const { calculateCashGain, calculateCashNeededForCurrentOrder, calculateCashNeededForPreviousOrder, calculateRealizedProfitAndUnsoldStocksCashGain, calculateExtraCashGenerated, calculateNewExtraCashGenerated } = require("../../calculations/calculations");
const { updateOrdersTradeStatusParameters, updateOrderTradesParameters } = require("../../orderTrade/orderUpdateMethods");
const { updateOrdersTradePerformanceParameters, updateOrdersTradeRelationParameters, createOrderTrades } = require("../../orderTrade/orderTradeMethods");
const { createTrade, updateTradeRelationParameters, findPreviousTradeId } = require("../../trade/tradeMethods");
const { updateLadderStatusParameters, updateLadderRelationParameters, updateLadderPerformanceParameters, updateLadderCalculatedParameters } = require("../../ladder/ladderUpdateMethods");
const { createOrUpdatePosition } = require("../../position/positionMethods");
const { updateOrderRelationParameters } = require("../../order/orderUpdateMethods");
const { updateAccountPerformanceParameters, updateAccountCalculatedValuesParameters } = require("../../account/accountUpdateMethods");
const { fetchDefaultBuySellQtyOfLadder, fetchLadderStepSize } = require("../../reuse/reuseable2Methods");
const { checkWithPrice } = require("../../order/orderGenerationMethods");
const { handleLimitOrdersValidations } = require("../../order/orderValidationMethods");
const { dd_positions } = require("../../../models/position/positionModels");
const { checkWithPricesDummy } = require("../../dummy/checkWithPricesDummy");
const { Op } = require("sequelize");
const { fetchLadderQuantity } = require("../../reuse/reusableMethods");
const { dd_trades } = require("../../../models/trade/tradeModels");
const { SmartAPI } = require("smartapi-javascript");

const { fetchAllPreviousOrderCancelledByBroker, fetchOrderDetailsByBrokerOrderId, fetchLadderDetails, processOrders, handleAngelOneWebSocketOrderStatusError, fetchUserOpenOrder, getUserIdsWithOpenOrders, createAngelOneGTTOrderObject, limitOrderToGtt, gttToLimitOrder, fetchGttOpenOrderList, fetchGttOpenOrderListByTickerIds, userSockets, userSocketConnecting } = require("./brokerWebSocketMethods");
const { executeOrderForFomoBuySellOrderRealTrading } = require("../../order/fomoOrderMethods");
const { dd_stock } = require("../../../models/stock/stockModel");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { dd_stock_price_range } = require("../../../models/stock/stockPriceRangeModel");
const { currentTime } = require("../../../helpers/moment");
const { createRealTradingOrder } = require("./brokerWebSocketService");
const TradingService = require("../../../broker/tradingService");

const WEBSOCKET_URL = "wss://tns.angelone.in/smart-order-update";

const angelOneWebsocketOrderStatus = async (user_id) => {
    try {
        console.log("In angelOneWebsocketOrderStatus");
        if (!user_id) {
            console.log("userId not found.......");
            return;
        }
        if (user_id && userSockets[user_id] && (userSockets[user_id].readyState === WebSocket.OPEN || userSockets[user_id].readyState === WebSocket.CONNECTING)) {
            console.log("Connection already exists or is being established for user:", user_id);
            return;
        }

        if (userSocketConnecting[user_id]) {
            console.log("WebSocket is already in the process of connecting for user:", user_id);
            return;
        }

        userSocketConnecting[user_id] = true;

        const dd_broker_details = await dd_broker.findOne({
            where: { reg_id: user_id, broker_name: "AngelOne" },
            raw: true,
        });

        if (!dd_broker_details || !dd_broker_details.broker_other_details.jwtToken) {
            throw new BadRequestError("Authorization token not found.");
        }

        const ws = new WebSocket(WEBSOCKET_URL, {
            headers: {
                Authorization: `Bearer ${dd_broker_details.broker_other_details.jwtToken}`,
            },
        });

        ws.on("open", () => {
            console.log("Connected to the WebSocket server.");
            ws.clientId = user_id;
            userSockets[user_id] = ws;
            delete userSocketConnecting[user_id];

            // setInterval(() => {
            //     if (ws.readyState === WebSocket.OPEN) {
            //         ws.ping();
            //         console.log("Sent ping");
            //     }
            // }, 1000);
        });

        ws.on("message", (data) => {
            try {
                const response = JSON.parse(data);
                // console.log("Received message:", response);
                if (response["order-status"]) {
                    handleAngelOneOrderStatus(response["order-status"], response, ws.clientId);
                }
            } catch (error) {
                throw error;
            }
        });

        // ws.on('pong', () => {
        //     console.log("Received pong, connection is alive");
        // });

        ws.on("error", async (error) => {
            try {
                await handleAngelOneWebSocketOrderStatusError(error);
            } catch (err) {
                const userId = ws.clientId ? ws.clientId : user_id;
                await create_user_activity(
                    `Error occurred for user: ${userId}`,
                    userId,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null
                );
                console.log("error_________________________________", userId, err)
            }
        });

        ws.on("close", () => {
            const user_id = ws.clientId;
            console.warn(`WebSocket connection closed for user ${user_id}. Removing from active sockets.`);
            console.warn(`ws.closedByUser:  ${ws.closedByUser} `);

            if (ws.closedByUser != true) {
                angelOneWebsocketOrderStatus(user_id);
            } else {
                delete userSockets[user_id];
                console.warn("socket disconnected....")
            }
        });


    } catch (error) {
        throw error;
    }
}

const closeWebSocketConnection = (user_id) => {
    if (userSockets[user_id]) {
        console.log(`Closing WebSocket connection for user ${user_id}`);

        const closeSocketTimeout = setTimeout(() => {
            userSockets[user_id].closedByUser = true;
            userSockets[user_id].close();
            delete userSockets[user_id];
        }, 5000);

        const previousCloseSocketTimeout = userSockets[user_id].closeSocketTimeout;
        clearInterval(previousCloseSocketTimeout);

        userSockets[user_id].closeSocketTimeout = closeSocketTimeout;

    }
}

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
                break;

            case "AB02": // Order Cancelled
                console.log("Order cancelled:", response);
                if (response?.orderData?.text == "Exchange Mass cancel") {
                    if (orderObject && orderObject.order_user_id == user_id) { // if this order is KOSH's app, then cancel
                        await handleCancelOrdersByBroker(orderObject);
                    }
                }
                break;
            case "AB03": // Order Rejected
                await handleRejectedOrder(orderObject, ladderDetails, response);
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

async function handleRejectedOrder(orderObject, ladderDetails, response) {
    try {
        console.log("__orderObject_____",orderObject);
        if (orderObject) {
            const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
            const message = response.orderData.text;
            const match = message.match(/Low Price Range:(\d+\.\d+)\s+High Price Range:(\d+\.\d+)/);
            console.log("match", match);
            if (match) {
                await handleRejectedOrderDueToCircuitLimit(orderObject, response, match)
            }

            const openOrderList = await fetchUserOpenOrder(orderObject.order_user_id, "REAL");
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
                order_follow_up: "Buy&Sell"
            },
            raw: true
        })

        if (!gttOrderDetails) {
            const user = {
                broker: "AngelOne",
                userId: orderObject.order_user_id
            }
            const traTradingService = new TradingService(user);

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
                    jsonData.buy_entry = convertToCurrency(gttOrderObject.order_open_price);
                    jsonData.buyQuantity = convertToUnits(gttOrderObject.order_units);
                } else {
                    jsonData.sell_entry = convertToCurrency(gttOrderObject.order_open_price);
                    jsonData.sellQuantity = convertToUnits(gttOrderObject.order_units);
                }

                await create_user_activity(
                    `${orderObject.order_stock_name} Limit ${orderObject.order_type == "BUY" ? "Buy" : "Sell"} Order: ${orderObject.order_id} converted to GTT Sell order: ${orderDetails.order_id}`,
                    gttOrderObject.order_user_id,
                    gttOrderObject.order_ladder_id,
                    jsonData,
                    type,
                    1,
                    null,
                );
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
            const traTradingService = new TradingService(user);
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

const executeOrderForRealTrading = async (
    orderObject,
    isInitialBuy,
    res,
    userId,
    tradingMode,
    order_status
) => {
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
            order_status: order_status
        };

        console.log("orderObject in executeOrderForRealTrading", orderObject)

        const ladderDetails = await dd_ladders_implementation.findByPk(
            orderObject.order_ladder_id, { raw: true }
        );

        let brokerOrderDetails = await realTradingBroker(order);

        console.log("brokerOrderDetails", brokerOrderDetails);


        // if (brokerOrderDetails.status == "Rejected") {
        //     await cancelRealOrder(orderObject.order_user_id, orderObject);
        // }

        if (orderObject.order_ladder_id == null &&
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
            } else if (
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
            } else if (
                brokerOrderDetails.status == "Executed" &&
                (orderObject.order_follow_up == "FomoBuyOrder" || orderObject.order_follow_up == "FomoSellOrder")
            ) {
                await executeOrderForFomoBuySellOrderRealTrading(
                    orderObject,
                    ladderDetails,
                    res,
                    userId,
                    tradingMode,
                    isInitialBuy,
                    brokerOrderDetails
                );
            } else if (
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
            } else if (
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
            } else if (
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
                    `${orderObject.order_id} ${orderObject.order_stock_name} BUY Order Executed.`,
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

                const cashGain = await calculateCashGain(
                    brokerOrderDetails.executedUnits,
                    brokerOrderDetails.executedPrice
                );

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
                    isInitialBuy //true
                );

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

                const cashNeededForCurrentOrder =
                    await calculateCashNeededForCurrentOrder(
                        orderObject,
                        ladderDetails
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
                const cashNeededForPreviousOrder = ladderDetails.lad_cash_needed;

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
                        res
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
                    res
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

                await updateAccountCalculatedValuesParameters(
                    orderObject,
                    cashGain,
                    differenceInPrevAndCurrentcashNeededOfALadder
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

                    await handleLimitOrders(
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
                    `${orderObject.order_id} ${orderObject.order_stock_name} BUY Order Executed.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    jsonData,
                    type,
                    1,
                    null,
                    res
                );

                type = `sellOrderClosed`;

                const cashGain = await calculateCashGain(
                    brokerOrderDetails.executedUnits,
                    brokerOrderDetails.executedPrice
                );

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

                const extraCashGenerated = await calculateNewExtraCashGenerated(
                    cashGain,
                    orderObject.order_id,
                    orderObject.order_ladder_id,
                    res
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
                    res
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

                const cashNeededForCurrentOrder =
                    await calculateCashNeededForCurrentOrder(
                        orderObject,
                        ladderDetails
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
                const cashNeededForPreviousOrder =
                    await calculateCashNeededForPreviousOrder(ladderDetails);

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
                        res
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
                    res
                );

                await updateAccountPerformanceParameters(
                    orderObject,
                    0,
                    extraCashGenerated
                );

                await updateAccountCalculatedValuesParameters(
                    orderObject,
                    cashGain,
                    differenceInPrevAndCurrentcashNeededOfALadder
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
                            orderObject.previous_ladder_order_id,
                        order_status: "OPEN",
                        order_id: { [Op.ne]: orderObject.order_id }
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
                        `${orderToCancel.order_stock_name} Sell Order Closed. ${orderToCancel.order_id}`,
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
                            order_follow_up: "Buy&Sell",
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
                                order_follow_up: "Buy&Sell"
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
                            `${orderToCancel.order_stock_name} Sell Order Closed. ${orderToCancel.order_id}`,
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

                        const orderListCreated = await handleLimitOrders(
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
                    `${orderObject.order_id} ${orderObject.order_stock_name} Sell Order Executed.`,
                    order.userId,
                    orderObject.order_ladder_id,
                    jsonData,
                    type,
                    1,
                    null,
                    res
                );

                const cashGain = await calculateCashGain(
                    brokerOrderDetails.executedUnits,
                    brokerOrderDetails.executedPrice
                );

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

                const extraCashGenerated = await calculateNewExtraCashGenerated(
                    cashGain,
                    orderObject.order_id,
                    orderObject.order_ladder_id,
                    res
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
                    res
                );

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

                const cashNeededForCurrentOrder =
                    await calculateCashNeededForCurrentOrder(
                        orderObject,
                        ladderDetails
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
                const cashNeededForPreviousOrder =
                    await calculateCashNeededForPreviousOrder(ladderDetails);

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
                    res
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
                    res
                );
                await updateAccountPerformanceParameters(
                    orderObject,
                    totalRealizedProfit,
                    extraCashGenerated
                );
                await updateAccountCalculatedValuesParameters(
                    orderObject,
                    totalUnsoldStockCashGain,
                    differenceInPrevAndCurrentcashNeededOfALadder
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
                        previous_ladder_order_id: orderObject.previous_ladder_order_id,
                        order_status: "OPEN",
                        order_id: { [Op.ne]: orderObject.order_id }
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
                        `${orderToCancel.order_stock_name} Buy Order Closed. ${orderToCancel.order_id}`,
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
                            order_follow_up: "Buy&Sell",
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
                                order_follow_up: "Buy&Sell"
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
                            `${orderToCancel.order_stock_name} Sell Order Closed. ${orderToCancel.order_id}`,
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

                    await handleLimitOrders(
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
                }
            }
        }
        else {
            // await create_user_activity(
            //   `Checking if ${orderObject.order_type
            //   } order is executable. \nIs market price (${convertToCurrency(
            //     price
            //   ).toFixed(2)}) has reached to ${orderObject.order_type} order ${orderObject.order_id
            //   } price (${convertToCurrency(orderObject.order_open_price).toFixed(
            //     2
            //   )}).`,
            //   userId,
            //   ladderDetails.lad_id,
            //   {},
            //   "Calculate Details",
            //   2,
            //   null,
            //   res
            // );

            // if (brokerOrderDetails.status == "Rejected") {
            //   await create_user_activity(
            //     `${orderObject.order_type} order ${orderObject.order_id
            //     } is not executed. Because market price (${convertToCurrency(
            //       price
            //     ).toFixed(2)}) ${orderObject.order_type == "BUY"
            //       ? "is not smaller than or equal"
            //       : "is not greater than or equal"
            //     } to ${orderObject.order_type} price (${convertToCurrency(
            //       orderObject.order_open_price
            //     ).toFixed(2)}).`,
            //     userId,
            //     ladderDetails.lad_id,
            //     {},
            //     "Calculate Details",
            //     2,
            //     null,
            //     res
            //   );
            // }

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
                        `${orderObject.order_id} ${orderObject.order_stock_name} Sell Order Executed.`,
                        order.userId,
                        orderObject.order_ladder_id,
                        jsonData,
                        type,
                        res
                    );

                    const cashGain = await calculateCashGain(
                        brokerOrderDetails.executedUnits,
                        brokerOrderDetails.executedPrice
                    );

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
                    const extraCashGenerated = await calculateExtraCashGenerated(
                        cashGain,
                        orderObject.order_id,
                        orderObject.order_ladder_id,
                        res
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
                        res
                    );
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

                    const cashNeededForCurrentOrder =
                        await calculateCashNeededForCurrentOrder(
                            orderObject,
                            ladderDetails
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
                    const cashNeededForPreviousOrder =
                        await calculateCashNeededForPreviousOrder(ladderDetails);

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
                        res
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
                        res
                    );

                    await updateAccountPerformanceParameters(
                        orderObject,
                        totalRealizedProfit,
                        extraCashGenerated
                    );

                    await updateAccountCalculatedValuesParameters(
                        orderObject,
                        totalUnsoldStockCashGain,
                        differenceInPrevAndCurrentcashNeededOfALadder
                    );

                    await updateTradeRelationParameters(
                        previousTradeId,
                        positionDetails.postn_id,
                        res
                    );

                    const orderToCancel = await dd_orders.findOne({
                        where: {
                            order_ladder_id: ladderDetails.lad_id,
                            previous_ladder_order_id: orderObject.previous_ladder_order_id,
                            order_status: "OPEN",
                            order_id: { [Op.ne]: orderObject.order_id },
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
                            `${orderObject.order_stock_name} Buy Order Closed. ${orderToCancel.order_id}`,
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
                                order_follow_up: "Buy&Sell",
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
                                    order_follow_up: "Buy&Sell"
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
                                `${orderToCancel.order_stock_name} Sell Order Closed. ${orderToCancel.order_id}`,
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
                }

                if (ladderDetails.continue_trading_after_hitting_target_price == 1) {
                    const open_price =
                        convertToCurrency(ladderDetails.lad_target_price) -
                        convertToCurrency(ladderDetails.lad_step_size);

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

                    let buyOrderObject = {
                        order_type: "BUY",
                        order_status: "OPEN",
                        order_ladder_name: orderObject.order_ladder_name,
                        order_user_id: orderObject.order_user_id,
                        order_position_id: orderObject.order_position_id,
                        order_ladder_id: orderObject.order_ladder_id,
                        order_automated: 1,
                        order_open_price: open_price,
                        order_trading_mode: orderObject.order_trading_mode,
                        order_units: ladderDetails.lad_default_buy_sell_quantity,
                        order_closed_units: 0,
                        order_cash_gain: 0,
                        order_realized_profit: 0,
                        order_exchange: orderObject.order_exchange,
                        order_ticker_id: orderObject.order_ticker_id,
                        order_stock_name: orderObject.order_stock_name,
                        previous_ladder_order_id: orderObject.order_id,
                        cumulative_executed_orders:
                            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
                        order_settled_trade_units: 0,
                        order_unsettled_trade_units: 0,
                        order_lad_unsold_stocks_cash_gain: 0.0,
                    };

                    const buyOrderDetails = await createRealTradingOrder(
                        buyOrderObject,
                    );

                    let orderTradeObject = {
                        ot_order_type: "BUY",
                        ot_order_status: "OPEN",
                        ot_user_id: orderObject.order_user_id,
                        ot_position_id: null,
                        ot_ladder_id: orderObject.order_ladder_id,
                        ot_automated: 1,
                        ot_trade_execution_price: null,
                        ot_trading_mode: orderObject.order_trading_mode,
                        ot_trade_units: 0,
                        ot_order_units: ladderDetails.lad_default_buy_sell_quantity,
                        ot_trade_order_units: ladderDetails.lad_default_buy_sell_quantity,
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
                    jsonData.buy_entry = convertToCurrency(open_price);
                    jsonData.buyQuantity = convertToUnits(
                        ladderDetails.lad_default_buy_sell_quantity
                    );

                    await create_user_activity(
                        `${buyOrderObject.order_stock_name} Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
                        buyOrderObject.order_user_id,
                        buyOrderObject.order_ladder_id,
                        jsonData,
                        type,
                        1,
                        null,
                        res
                    );

                } else {
                    const lad_inactivate_time = new Date();
                    await dd_ladders_implementation.update(
                        { lad_status: "INACTIVE", lad_inactivate_time: lad_inactivate_time, },
                        { where: { lad_id: orderObject.order_ladder_id } }
                    );
                }
            }
        }

        const openOrderList = await fetchUserOpenOrder(orderObject.order_user_id, "REAL");
        if (openOrderList.length == 0) {
            closeWebSocketConnection(orderObject.order_user_id);
        }

    } catch (error) {
        throw error;
    }
}

// const createRealTradingOrder = async (orderObject, options = {}) => {
//     try {
//         const user = {
//             broker: "AngelOne",
//             userId: orderObject.order_user_id
//         }
//         const traTradingService = new TradingService(user);

//         console.log("IN createRealTradingOrder", orderObject)
//         if (!orderObject.order_original_id) {
//             const largestOriginalId = await dd_orders.max("order_original_id");
//             orderObject.order_original_id = largestOriginalId + 1;
//         }

//         let duplicateOrderList = [];
//         let createOrderList = [];

//         let isDuplicateOrder = await dd_orders.findOne({
//             where: orderObject,
//             raw: true,
//         });

//         console.log(isDuplicateOrder)
//         if (isDuplicateOrder != null && options.GTT_ORDER) {
//             duplicateOrderList.push(orderObject);
//         } else {
//             console.log("Going in angelOneWebsocketOrderStatus");
//             await angelOneWebsocketOrderStatus(orderObject.order_user_id);

//             const message = await verifyOrderBookOfUser(orderObject.order_user_id);
//             console.log("message", message);

//             // before creating new order clear timeOut if there is any close socket connection exist
//             if (userSockets[orderObject.order_user_id]?.closeSocketTimeout) {
//                 const previousCloseSocketTimeout = userSockets[orderObject.order_user_id].closeSocketTimeout;
//                 clearTimeout(previousCloseSocketTimeout);
//             }

//             // const response = await traTradingService.placeOrder(orderObject, options);
//             const response ={}
//             // const response = await angelOnePlaceOrder(createAngelOnePlaceOrderObject(orderObject, options), orderObject);

//             console.log("response from angelOnePlaceOrder", response);
//             if (response.status == true) {
//                 orderObject.broker_order_id = response.data.orderid;
//                 orderObject.broker_uid = response.data.uniqueorderid;

//                 const placeOrderDetails = await angelOneIndividualOrderStatus(orderObject.order_user_id, response.data.uniqueorderid);
//                 console.log("placeOrderDetails", placeOrderDetails);

//                 if (placeOrderDetails.status == "open" || placeOrderDetails.status == "complete") {
//                     const orderDetails = await fetchOrderDetailsByBrokerOrderId(response.data.orderid);
//                     createOrderList.push(orderDetails);

//                 } else if (placeOrderDetails.status == "rejected") {
//                     const orderDetails = await fetchOrderDetailsByBrokerOrderId(response.data.orderid);
//                     // If reason is ckt limit
//                     if (placeOrderDetails.text.includes("circuit limit")) {
//                         createOrderList.push(orderDetails);
//                     } else {
//                         await dd_orders.update({ order_status: "REJECTED_BY_BROKER" }, { where: { order_id: orderDetails.order_id } });
//                         throw new InternalServerError("Order rejected by AngelOne", 422, placeOrderDetails.text);
//                     }
//                 }
//             } else {
//                 console.log("Error in createRealTradingOrder", response.errorcode);
//                 throw new InternalServerError(response.message, response.errorcode);
//             }

//             return {
//                 status: true,
//                 duplicateOrderList: duplicateOrderList,
//                 createOrderList: createOrderList,
//             };
//         }
//     } catch (error) {
//         console.log("Error in createRealTradingOrder: ", error);
//         throw error;
//         // return { status: false, message: "Error", error: error };
//     }
// };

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
        console.log("IN recreateRealTradingOrder");

        const cancelled_order = await fetchAllPreviousOrderCancelledByBroker();
        const sortedOrder = []
        for (const ticker_id in cancelled_order) {
            const stock = await dd_stock.findOne({ where: { ticker_id: ticker_id }, raw: true })
            const currentPrice = stock.ticker_price;

            cancelled_order[ticker_id] = cancelled_order[ticker_id].sort((a, b) => {
                const diffA = Math.abs(a.order_open_price - currentPrice);
                const diffB = Math.abs(b.order_open_price - currentPrice);
                return diffB - diffA;
            });
            sortedOrder.push(...cancelled_order[ticker_id]);
        }

        const userIds = sortedOrder.map(order => order.order_user_id);
        const loginDetails = await dd_broker.findAll({ where: { reg_id: userIds, broker_name: "AngelOne" }, raw: true });

        if (loginDetails.length > 0) {
            for (const broker_details of loginDetails) {
                if (broker_details?.broker_api_credentials?.api_key &&
                    broker_details?.broker_api_credentials?.password &&
                    broker_details?.broker_api_credentials?.client_code
                ) {
                    // need authenticator secret key to generate token
                    // console.log("broker_details..",broker_details)
                    try {
                        const token = TOTP.generate("MT2NLR3RCXXUHSLTIQGCO7BM34");
                        const { client_code, password, api_key } = broker_details.broker_api_credentials;
                        const smart_api = new SmartAPI({ api_key: api_key });
                        const sessionData = await smart_api.generateSession(client_code, password, `${token.otp}`)
                            .catch((err) => {
                                throw new SessionRequestError(`Session generation error: ${err}`);
                            });
                        if (sessionData.status == true) {
                            const { jwtToken, feedToken, refreshToken } = sessionData.data;
                            await dd_broker.update(
                                { broker_other_details: { jwtToken: jwtToken, refreshToken: refreshToken, feedToken: feedToken } },
                                { where: { reg_id: broker_details.reg_id, broker_name: broker_details.broker_name } },
                                { raw: true }
                            )
                        }
                    } catch (error) {
                        console.log("error in recreating order", error);
                    }


                }
            }
            await processOrders(sortedOrder, createRealTradingOrder);
        }

    } catch (error) {
        console.log("Error in recreateRealTradingOrder: ", error);
        throw error;
    }
};

const initializeSocketsForOpenOrders = async () => {
    try {
        const userIds = await getUserIdsWithOpenOrders();
        if (userIds.length > 0) {
            for (const user_id of userIds) {
                try {
                    await angelOneWebsocketOrderStatus(user_id);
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
                const order_book_details = await angelOneOrderBookMethod(user_id);
                const db_open_order = await fetchUserOpenOrder(user_id, "REAL");

                const order_book_set = new Set();

                if (order_book_details.data) {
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
                            await cancelGTTRealOrder(orderToCancel);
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
    angelOneWebsocketOrderStatus,
    handleCompletedOrder,
    createRealTradingOrder,
    recreateRealTradingOrder,
    handleCancelOrdersByBroker,
    closeWebSocketConnection,
    handleExecutedOrdersOnRestart,
    initializeSocketsForOpenOrders,
    verifyRangeOfStock,
    checkToConvertGttOrderToLimitOrder
}