const { Op } = require("sequelize");
const { BrokerInterface } = require("../../broker/broker");
const TradingService = require("../../broker/tradingService");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_positions } = require("../../models/position/positionModels");
const { dd_trades } = require("../../models/trade/tradeModels");
const { updateCountFieldsInAccountTbl } = require("../account/accountMethods");
const { updateAccountPerformanceParameters, updateAccountCalculatedValuesParameters } = require("../account/accountUpdateMethods");
const { create_user_activity } = require("../activity/activityMethods");
const { realTradingBroker } = require("../broker/brokerMethods");
const { calculateCashGain, calculateFutureStockToBuyAndUpdate, calculateNewCashNeededForCurrentOrder, calculateRealizedProfitAndUnsoldStocksCashGain, calculateNewExtraCashGenerated } = require("../calculations/calculations");
const { InternalServerError } = require("../errorhandler/responseHandler");
const { updateLadderStatusParameters, updateLadderRelationParameters, updateLadderPerformanceParameters, updateLadderCalculatedParameters } = require("../ladder/ladderUpdateMethods");
const { executeOrderForFomoBuySellOrderRealTrading } = require("../order/fomoOrderMethods");
const { checkWithPrice } = require("../order/orderGenerationMethods");
const {   } = require("../order/orderMethods");
const { updateOrderRelationParameters } = require("../order/orderUpdateMethods");
const { handleLimitOrdersValidations } = require("../order/orderValidationMethods");
const { updateOrdersTradeStatusParameters, updateOrdersTradePerformanceParameters, updateOrdersTradeRelationParameters, createOrderTrades } = require("../orderTrade/orderTradeMethods");
const { updateOrderTradesParameters } = require("../orderTrade/orderUpdateMethods");
const { createOrUpdatePosition } = require("../position/positionMethods");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const { fetchLadderQuantity } = require("../reuse/reusableMethods");
const { fetchDefaultBuySellQtyOfLadder, fetchLadderStepSize } = require("../reuse/reuseable2Methods");
const { createTrade, updateTradeRelationParameters, findPreviousTradeId } = require("../trade/tradeMethods");
const { fetchOrderDetailsByBrokerGttOrderId, fetchUserNormalOpenOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketMethods");
const { reduceOrderExtremeOrderNotExecuted } = require("../websocket/angelOneWebSocket/brokerWebSocketService");
const userSocketConnecting = {}
const userSockets = {}


const createRealTradingOrder = async (orderObject, options = {}) => {
     
    try {
        let isInitialBuy = false;
        if (options.isInitialBuy && options.isInitialBuy == true) {
            isInitialBuy = options.isInitialBuy;
        }

        console.log("IN createRealTradingOrder", orderObject)
        if (!orderObject.order_original_id) {
            const largestOriginalId = await dd_orders.max("order_original_id");
            orderObject.order_original_id = largestOriginalId + 1;
        }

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
            const brokerInterface = new BrokerInterface();

             brokerInterface.adjustOrderPrice(orderObject);
          

            // await traTradingService.webSocketOrderStatus(orderObject.order_user_id);

            // await traTradingService.verifyOrderBookofUser(orderObject.order_user_id)

            // const message = await verifyOrderBookOfUser(orderObject.order_user_id);

            // before creating new order clear timeOut if there is any close socket connection exist
            if (userSockets[orderObject.order_user_id]?.closeSocketTimeout) {
                const previousCloseSocketTimeout = userSockets[orderObject.order_user_id].closeSocketTimeout;
                clearTimeout(previousCloseSocketTimeout);
            }

            // before placing any order check weather open order price is outside the circuit limit or not
            const ltp_data = await brokerInterface.getMarketData(orderObject.order_ticker_id ,orderObject.order_user_id );

            let isGttOrder = false;
            let responseFromPlacedOrder = {}
            if (convertToCurrency(orderObject.order_open_price) >= convertToCurrency(ltp_data.lowerCircuit)
                && convertToCurrency(orderObject.order_open_price) <= convertToCurrency(ltp_data.upperCircuit)) {
                responseFromPlacedOrder = await traTradingService.placeOrder(orderObject, options);
            } else {
                isGttOrder = true
                responseFromPlacedOrder = await traTradingService.placeGttOrder(orderObject, options);
            }

            // const response = await angelOnePlaceOrder(createAngelOnePlaceOrderObject(orderObject, options), orderObject);
            if (responseFromPlacedOrder.status == true) {
                if (isGttOrder) {
                    orderObject.broker_gtt_id = responseFromPlacedOrder.data.id;
                    const placeOrderDetails = await traTradingService.getGttOrderDetails({ broker_gtt_id: responseFromPlacedOrder.data.id });

                    if (placeOrderDetails.status == "NEW") {
                        const orderDetails = await fetchOrderDetailsByBrokerGttOrderId(responseFromPlacedOrder.data.id);
                        createOrderList.push(orderDetails);
                    }

                } else {
                    orderObject.broker_order_id = responseFromPlacedOrder.data.orderid;
                    orderObject.broker_uid = responseFromPlacedOrder.data.uniqueorderid;

                    const placeOrderDetails = await traTradingService.getOrderDetails({ broker_uid: responseFromPlacedOrder.data.uniqueorderid });
                    // const placeOrderDetails = await angelOneIndividualOrderStatus(orderObject.order_user_id, responseFromPlacedOrder.data.uniqueorderid);
                    console.log("placeOrderDetails", placeOrderDetails);
                    const brokerInterface = new BrokerInterface();

                    if (placeOrderDetails.status == "open" || placeOrderDetails.status == "complete") {
                        const orderDetails = brokerInterface.fetchOrderDetailsByBrokerOrderId(responseFromPlacedOrder.data.orderid);
                        orderObject.order_id = orderDetails.order_id;
                        createOrderList.push(orderDetails);

                    } else if (placeOrderDetails.status == "rejected") {
                        const orderDetails = await brokerInterface.fetchOrderDetailsByBrokerOrderId(responseFromPlacedOrder.data.orderid);
                        orderObject.order_id = orderDetails.order_id;
                        // If reason is ckt limit
                        if (placeOrderDetails.text.includes("circuit limit")) {
                            createOrderList.push(orderDetails);
                        } else {
                            await dd_orders.update({ order_status: "REJECTED_BY_BROKER" }, { where: { order_id: orderDetails.order_id } });
                            throw new InternalServerError("Order rejected by AngelOne", 422, placeOrderDetails.text);
                        }
                    }
                }


            } else {
                console.log("Error in createRealTradingOrder", responseFromPlacedOrder.errorcode);
                throw new InternalServerError(responseFromPlacedOrder.message, responseFromPlacedOrder.errorcode);
            }

            if (isInitialBuy == true) {
                console.log("Adding order to queue for processing...");
                // await orderQueue.add(orderObject, { delay: 120000 });
                // await orderQueue.add(orderObject, { delay: 1000 * 30 }); // 30 seconds delay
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

const executeOrderForRealTrading = async(
    orderObject,
    isInitialBuy,
    res,
    userId,
    tradingMode,
    order_status
)=>{
    const { handleExecutionOfModifyTargetOrder,updateLadderRecentOrderAndPrevNextParameters ,
        executeClosePositionSellOrderForRealTrading ,executeDeleteLadderSellOrderForRealTrading ,
         executePartialNoFollowUpOrderForRealTrading ,handleExecutionOfReplicateTradeOrder,
        handleExecutionOfReduceTradeOrder ,updateOrderStatusParameters ,
        updateNumberOfTradesCountOfLadder ,updateOrderPerformanceParameters,
    updateCumulativeExtraCashGenerated ,fetchAllOpenOrderOfByLadId,
cancelGTTRealOrder, cancelRealOrder, handleLimitOrders  } = require("../order/orderMethods")
const { closeWebSocketConnection} = require("../websocket/angelOneWebSocket/brokerWebSocketController")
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

        console.log("orderObject in executeOrderForRealTrading", orderObject,isInitialBuy , userId, res,tradingMode,order_status)


        const ladderDetails = await dd_ladders_implementation.findByPk(
            orderObject.order_ladder_id, { raw: true }
        );

        let brokerOrderDetails = await realTradingBroker(order);

        console.log("brokerOrderDetails", brokerOrderDetails);


        // if (brokerOrderDetails.status == "Rejected") {
        //     await cancelRealOrder(orderObject.order_user_id, orderObject);
        // }
        // sendOrderExecutionNotification(orderObject,orderObject.order_user_id)
        if(orderObject.order_status == "CLOSED"){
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

                const currentFutureStockToBuy = await calculateFutureStockToBuyAndUpdate(order.price, ladderDetails.lad_default_buy_sell_quantity, ladderDetails.lad_step_size, order.units, orderObject.order_ladder_id, isInitialBuy);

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

                const cashNeededForCurrentOrder =
                    await calculateNewCashNeededForCurrentOrder(
                        orderObject,
                        currentFutureStockToBuy,
                        isInitialBuy,
                        brokerOrderDetails.executedUnits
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

                console.log("orderTradeData",orderTradeData)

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

                const currentFutureStockToBuy = await calculateFutureStockToBuyAndUpdate(order.price, ladderDetails.lad_default_buy_sell_quantity, ladderDetails.lad_step_size, order.units, orderObject.order_ladder_id);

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

                const cashNeededForCurrentOrder =
                    await calculateNewCashNeededForCurrentOrder(
                        orderObject,
                        currentFutureStockToBuy,
                        false,
                        brokerOrderDetails.executedUnits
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

                const extraCashGenerated = await calculateNewExtraCashGenerated(
                    cashGain,
                    orderObject.order_id,
                    orderObject.order_ladder_id,
                    res,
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

                const currentFutureStockToBuy =
                    await calculateFutureStockToBuyAndUpdate(
                        order.price,
                        ladderDetails.lad_default_buy_sell_quantity,
                        ladderDetails.lad_step_size,
                        order.units,
                        orderObject.order_ladder_id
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

                const cashNeededForCurrentOrder =
                    await calculateNewCashNeededForCurrentOrder(
                        orderObject,
                        currentFutureStockToBuy,
                        false,
                        brokerOrderDetails.executedUnits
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

                const extraCashGenerated = await calculateNewExtraCashGenerated(
                    cashGain,
                    orderObject.order_id,
                    orderObject.order_ladder_id,
                    res,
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

                    const currentFutureStockToBuy = await calculateFutureStockToBuyAndUpdate(order.price, ladderDetails.lad_default_buy_sell_quantity, ladderDetails.lad_step_size, order.units, orderObject.order_ladder_id);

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

                    const cashNeededForCurrentOrder =
                        await calculateNewCashNeededForCurrentOrder(
                            orderObject,
                            currentFutureStockToBuy,
                            false,
                            brokerOrderDetails.executedUnits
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

                    const extraCashGenerated = await calculateNewExtraCashGenerated(
                        cashGain,
                        orderObject.order_id,
                        orderObject.order_ladder_id,
                        res,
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

                } else {
                    const lad_inactivate_time = new Date();
                    await dd_ladders_implementation.update(
                        { lad_status: "INACTIVE", lad_inactivate_time: lad_inactivate_time, },
                        { where: { lad_id: orderObject.order_ladder_id } }
                    );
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
}

module.exports = {
    createRealTradingOrder,
    executeOrderForRealTrading
 }