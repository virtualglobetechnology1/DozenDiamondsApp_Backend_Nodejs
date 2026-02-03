const { Op } = require("sequelize");
const { dd_ladders_implementation } = require("../../../models/ladder/ladderModels");
const { dd_orders } = require("../../../models/order/orderModel");
const { AuthorizationError, InternalServerError, BadRequestError, ForbiddenError, NotFoundError } = require("../../errorhandler/responseHandler");
const { create_user_activity } = require("../../activity/activityMethods");
const { convertToUnits, convertToCurrency } = require("../../reuse/conversion");
const { dd_orders_trades } = require("../../../models/ordersTrades/ordersTradesModel");
const { generateThreadId } = require("../../calculations/calculations");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { USE_REALTIME_WEBSOCKET_FOR_SHOONYA, USE_REALTIME_WEBSOCKET_FOR_SHERKHAN } = require("../../../helpers/constants/brokerContant");

const userSockets = {}; // Object to store WebSocket instances per user
const userSocketConnecting = {}; // to prevent multiple connections from being made while one is still establishing.
const reconnectTimers = {};         // Tracks per-user reconnect timers
const reconnectBackoff = {};        // Tracks per-user backoff delay
const HEARTBEAT_INTERVAL = 10000; // 10 seconds

const fetchAllPreviousOrderCancelledByBroker = async () => {
    const ordersCancelByBroker = await dd_orders.findAll({
        where: {
            order_status: "CANCELED",
            order_trading_mode: "REAL",
            order_cancelled_by_broker: "YES",
            isDeletedOrders: false,
            order_follow_up: { [Op.ne]: "Cash_holding_order" },
        },
        raw: true
    });

    const threadId = generateThreadId();
    const filteredOrders = {}
    const processedOriginalIds = new Set();
    for (const order of ordersCancelByBroker) {
        if (processedOriginalIds.has(order.order_original_id)) {
            continue;
        }
        processedOriginalIds.add(order.order_original_id);

        if (!filteredOrders[order.order_ticker_id]) {
            filteredOrders[order.order_ticker_id] = [];
        }
        filteredOrders[order.order_ticker_id].push(order);
    }
    console.log("IN filtered", filteredOrders);

    await create_user_activity(
        "filteredOrders",
        null,
        null,
        { filteredOrders },
        "Logging calls",
        5,
        null,
        null,
        threadId
    );
    
    return filteredOrders;
}

async function fetchOrderDetailsByBrokerOrderId(brokerOrderId) {
    return dd_orders.findOne({ where: { broker_order_id: brokerOrderId }, raw: true });
}

async function fetchOrderDetailsByBrokerGttOrderId(broker_gtt_id) {
    return dd_orders.findOne({ where: { broker_gtt_id: broker_gtt_id }, raw: true });
}

async function fetchLadderDetails(orderLadderId) {
    return dd_ladders_implementation.findByPk(orderLadderId, { raw: true });
}

const processOrders = async (orders, createRealTradingOrder) => {
    try {
        for (const order of orders) {
            try {
                const orderObject = {
                    order_type: order.order_type,
                    order_status: "OPEN",
                    order_user_id: order.order_user_id,
                    order_position_id: order.order_position_id,
                    order_ladder_id: order.order_ladder_id,
                    order_automated: order.order_automated,
                    order_open_price: order.order_open_price,
                    order_trading_mode: order.order_trading_mode,
                    order_units: order.order_units,
                    order_closed_units: order.order_closed_units,
                    order_cash_gain: order.order_cash_gain,
                    order_execution_price: order.order_execution_price,
                    order_extra_cash_generated: order.order_extra_cash_generated,
                    order_realized_profit: order.order_realized_profit,
                    order_exchange: order.order_exchange,
                    order_ticker_id: order.order_ticker_id,
                    order_stock_name: order.order_stock_name,
                    order_ladder_name: order.order_ladder_name,
                    order_follow_up: order.order_follow_up,
                    next_ladder_order_id: order.next_ladder_order_id,
                    previous_ladder_order_id: order.previous_ladder_order_id,
                    manual_order_trade_id: order.manual_order_trade_id,
                    follow_up_price: order.follow_up_price,
                    cumulative_extra_cash_generated_in_ladder: order.cumulative_extra_cash_generated_in_ladder,
                    order_original_id: order.order_original_id,
                    cumulative_executed_orders: order.cumulative_executed_orders,
                    order_settled_trade_units: order.order_settled_trade_units,
                    order_unsettled_trade_units: order.order_unsettled_trade_units,
                    order_lad_unsold_stocks_cash_gain: order.order_lad_unsold_stocks_cash_gain,
                };


                const createdOrder = await createRealTradingOrder(orderObject);
                if (createdOrder.createOrderList.length > 0 && createdOrder.createOrderList[0].order_id) {
                    await dd_orders.update({ order_status: "CANCELLED_BY_BROKER" }, { where: { order_id: order.order_id } });

                    const orderTrade = await dd_orders_trades.findOne({
                        where: { ot_order_id: order.order_id },
                        raw: true
                    });

                    try {
                        if (orderTrade) {
                            const orderTradeObject = recreateOrderTradeRelationObject(orderTrade);
                            orderTradeObject.ot_order_id = createdOrder.createOrderList[0].order_id;
                            await dd_orders_trades.create(orderTradeObject);
                        }
                    } catch (error) {
                        await create_user_activity(
                            "Error occurred in recreating trades",
                            order.order_id,
                            null,
                            { error: error.message },
                            "Logging Bugs",
                            4,
                            null
                        );

                        await dd_orders_trades.update(
                            { ot_order_id: createdOrder.createOrderList[0].order_id },
                            { where: { ot_order_id: order.order_id } }
                        );
                    }

                }
            } catch (error) {
                const userId = convertToUnits(order.order_user_id);
                await create_user_activity(
                    "Error in processOrders",
                    userId,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null
                );
                console.log("error in processOrders", error);
            }
        }
    } catch (error) {
        throw error;
    }
};

const recreateOrderTradeRelationObject = (orderTrade) => {
    const orderTradeObject = {
        ot_order_type: orderTrade.ot_order_type,
        ot_order_status: "OPEN",
        ot_user_id: orderTrade.ot_user_id,
        ot_position_id: orderTrade.ot_position_id,
        ot_ladder_id: orderTrade.ot_ladder_id,
        ot_automated: 1,
        ot_trade_id: orderTrade.ot_trade_id || null,
        ot_trade_execution_price: orderTrade.ot_trade_execution_price,
        ot_trading_mode: orderTrade.ot_trading_mode,
        ot_trade_units: orderTrade.ot_trade_units,
        ot_order_units: orderTrade.ot_order_units,
        ot_trade_order_units: orderTrade.ot_trade_order_units,
        ot_trade_buy_price: orderTrade.ot_trade_buy_price,
        ot_order_closed_units: orderTrade.ot_order_closed_units,
        ot_cash_gain: orderTrade.ot_cash_gain,
        ot_realized_profit: orderTrade.ot_realized_profit,
        ot_exchange: orderTrade.ot_exchange,
    };
    return orderTradeObject;
}

const handleAngelOneWebSocketOrderStatusError = (error) => {
    try {
        const errorMessage = error.message;
        if (errorMessage.split(" ").includes("403")) {
            console.log("Your authorization token has expired. Please log in again with your broker account to continue.")
            // implement re-login code for user to handle token expiration 
            throw new AuthorizationError("Your authorization token has expired. Please log in again with your broker account to continue.", 403);
        } else if (errorMessage.split(" ").includes("401")) {
            throw new AuthorizationError("Your authorization token is invalid. Please log in again with your broker account to continue.", 401);
        } else if (errorMessage.split(" ").includes("429")) {

            throw new AuthorizationError("Connection limit exceeded. Please try again later.", 429);
        } else {
            throw new InternalServerError("WebSocket error:" + errorMessage);
        }
    } catch (error) {
        throw error
        // reject(error);
    }
};

const handleAngelOneErrorStatus = (error) => {
    try {
        const code = error.errorcode || error.errorCode;
        if (code == "AG8001") {
            console.log("Invalid authentication token. Please log in to your Angel One account again.")
            throw new AuthorizationError("Invalid authentication token. Please log in to your Angel One account again.", 401);
        }
        else if (code == "AG8002") {
            throw new AuthorizationError("Authentication token has expired. Please log in to your Angel One account again.", 401);
        }
        else if (code == "AG8002") {
            throw new AuthorizationError("Authentication token has expired. Please log in to your Angel One account again.", 401);
        }
        else if (code == "AG8003") {
            throw new AuthorizationError("Authentication token is missing. Please log in to your Angel One account.", 401);
        }
        else if (code == "AB8050") {
            throw new AuthorizationError("Invalid refresh token. Please log in to your Angel One account again.", 401);
        }
        else if (code == "AB1000") {
            throw new AuthorizationError("Refresh token has expired. Please log in to your Angel One account again.", 401);
        }
        else if (code == "AB1001") {
            throw new BadRequestError("Invalid email format. Please enter a valid email address registered with Angel One.", 400);
        }
        else if (code == "AB1002") {
            throw new BadRequestError("Password length is invalid. Please follow Angel One's password requirements.", 400);
        }
        else if (code == "AB1003") {
            throw new BadRequestError("A user with this email already exists in Angel One.", 409);
        }
        else if (code == "AB1004") {
            throw new InternalServerError("Something went wrong on Angel One. Please try again later.", 500, "Please re-login to your broker account.");
        }
        else if (code == "AB1005") {
            throw new BadRequestError("Invalid user type. Only 'USER' type is allowed in Angel One.", 400);
        }
        else if (code == "AB1006") {
            throw new ForbiddenError("Your Angel One account is blocked from trading. Please contact Angel One support.", 403);
        }
        else if (code == "AB1007") {
            throw new InternalServerError("Invalid Token", 502, "Invalid Token, An error occurred while processing the request through Angel One’s AMX system. Please re-login to your broker account.");
        }
        else if (code == "AB1008") {
            throw new BadRequestError("Invalid order variety specified in your Angel One request.", 400);
        }
        else if (code == "AB1009") {
            throw new NotFoundError("The specified symbol was not found in Angel One.", 404);
        }
        else if (code == "AB1010") {
            throw new AuthorizationError("Angel One AMX session has expired. Please re-authenticate.", 401);
        }
        else if (code == "AB1011") {
            throw new AuthorizationError("You are not logged in to Angel One. Please log in to continue.", 401);
        }
        else if (code == "AB1012") {
            throw new BadRequestError("Invalid product type specified in the Angel One request.", 400);
        }
        else if (code == "AB1013") {
            throw new NotFoundError("Order not found in your Angel One account. Please check the order ID.", 404);
        }
        else if (code == "AB1014") {
            throw new NotFoundError("Trade not found in Angel One. Please verify the trade ID.", 404);
        }
        else if (code == "AB1015") {
            throw new NotFoundError("Holding not found in your Angel One portfolio.", 404);
        }
        else if (code == "AB1016") {
            throw new NotFoundError("Position not found in Angel One.", 404);
        }
        else if (code == "AB1017") {
            throw new BadRequestError("Failed to convert position in Angel One. Please try again.", 400);
        }
        else if (code == "AB1018") {
            throw new InternalServerError("Failed to retrieve symbol details from Angel One. Please try again later.", 502);
        }
        else if (code == "AB2000") {
            throw new InternalServerError("An unknown error occurred on Angel One.", 500);
        }
        else if (code == "AB2001") {
            throw new InternalServerError("Internal server error on Angel One. Please try again later.", 500);
        }
        else if (code == "AB1031") {
            throw new BadRequestError("The old password does not match your Angel One account.", 400);
        }
        else if (code == "AB1032") {
            throw new NotFoundError("User not found in Angel One. Please check the user details.", 404);
        }
        else if (code == "AB2002") {
            throw new ForbiddenError("ROBO order placement is currently blocked by Angel One.", 403);
        }
        else if (code == "AB4008") {
            throw new BadRequestError("Order tag must be less than 20 characters for Angel One.", 400);
        }
        else if (code == "AB9028") {
            throw new BadRequestError("Order not found.", 400);
        }
    } catch (error) {
        throw error
        // reject(error);
    }
};
const fetchUserNormalOpenOrder = async (user_id, trading_mode) => {
    return await dd_orders.findAll({ where: { order_user_id: user_id, order_status: "OPEN", isDeletedOrders: false, order_trading_mode: trading_mode, order_follow_up: { [Op.ne]: "Cash_holding_order" }, broker_uid: { [Op.ne]: null }, broker_gtt_id: null }, raw: true });
}

const getUserIdsWithOpenOrders = async () => {
    try {
        const userIds = await dd_orders.findAll({ where: { order_status: "OPEN", order_trading_mode: "REAL", isDeletedOrders: false }, attributes: ["order_user_id"], raw: true });
        const userIdsSet = new Set(userIds.map((user) => user.order_user_id));
        if (userIdsSet.size > 0) return [...userIdsSet];
        else return []

    } catch (error) {
        throw error;
    }
}

const createAngelOneGTTOrderObject = (orderObject, options = {}) => {
    const gtt_order_obj = {
        exchange: orderObject.order_exchange,
        tradingsymbol: orderObject.order_stock_name,
        transactiontype: orderObject.order_type,
        triggerprice: orderObject.order_open_price,
        qty: orderObject.order_type == "BUY" ? orderObject.order_units : -orderObject.order_units
    }
    return gtt_order_obj;
}

const gttToLimitOrder = (orderObject) => {
    const limitOrder = {
        order_type: orderObject.order_type,
        order_status: "OPEN",
        order_user_id: orderObject.order_user_id,
        order_position_id: orderObject.order_position_id,
        order_ladder_id: orderObject.order_ladder_id,
        order_automated: orderObject.order_automated,
        order_open_price: orderObject.order_open_price,
        order_trading_mode: orderObject.order_trading_mode,
        order_units: orderObject.order_units,
        order_closed_units: orderObject.order_closed_units,
        order_cash_gain: orderObject.order_cash_gain,
        order_execution_price: orderObject.order_execution_price,
        order_extra_cash_generated: orderObject.order_extra_cash_generated,
        order_realized_profit: orderObject.order_realized_profit,
        order_exchange: orderObject.order_exchange,
        order_ticker_id: orderObject.order_ticker_id,
        order_stock_name: orderObject.order_stock_name,
        order_ladder_name: orderObject.order_ladder_name,
        order_follow_up: orderObject.order_follow_up,
        next_ladder_order_id: orderObject.next_ladder_order_id,
        previous_ladder_order_id: orderObject.previous_ladder_order_id,
        manual_order_trade_id: orderObject.manual_order_trade_id,
        follow_up_price: orderObject.follow_up_price,
        cumulative_extra_cash_generated_in_ladder: orderObject.cumulative_extra_cash_generated_in_ladder,
        order_original_id: orderObject.order_original_id,
        cumulative_executed_orders: orderObject.cumulative_executed_orders,
        order_settled_trade_units: orderObject.order_settled_trade_units,
        order_unsettled_trade_units: orderObject.order_unsettled_trade_units,
        order_lad_unsold_stocks_cash_gain: orderObject.order_lad_unsold_stocks_cash_gain,
    };
    return limitOrder;
}
const limitOrderToGtt = (orderObject) => {
    const gtt_order = {
        order_type: orderObject.order_type,
        order_status: "OPEN",
        order_user_id: orderObject.order_user_id,
        order_position_id: orderObject.order_position_id,
        order_ladder_id: orderObject.order_ladder_id,
        order_automated: orderObject.order_automated,
        order_open_price: orderObject.order_open_price,
        order_trading_mode: orderObject.order_trading_mode,
        order_units: orderObject.order_units,
        order_closed_units: orderObject.order_closed_units,
        order_cash_gain: orderObject.order_cash_gain,
        order_execution_price: orderObject.order_execution_price,
        order_extra_cash_generated: orderObject.order_extra_cash_generated,
        order_realized_profit: orderObject.order_realized_profit,
        order_exchange: orderObject.order_exchange,
        order_ticker_id: orderObject.order_ticker_id,
        order_stock_name: orderObject.order_stock_name,
        order_ladder_name: orderObject.order_ladder_name,
        order_follow_up: orderObject.order_follow_up,
        next_ladder_order_id: orderObject.next_ladder_order_id,
        previous_ladder_order_id: orderObject.previous_ladder_order_id,
        manual_order_trade_id: orderObject.manual_order_trade_id,
        follow_up_price: orderObject.follow_up_price,
        cumulative_extra_cash_generated_in_ladder: orderObject.cumulative_extra_cash_generated_in_ladder,
        order_original_id: orderObject.order_original_id,
        cumulative_executed_orders: orderObject.cumulative_executed_orders,
        order_settled_trade_units: orderObject.order_settled_trade_units,
        order_unsettled_trade_units: orderObject.order_unsettled_trade_units,
        order_lad_unsold_stocks_cash_gain: orderObject.order_lad_unsold_stocks_cash_gain,
    };
    return gtt_order;
}

const fetchGttOpenOrderList = async () => {
    const gttOpenOrderList = await dd_orders.findAll({
        where: {
            order_status: "OPEN",
            order_trading_mode: "REAL",
            isDeletedOrders: false,
            broker_gtt_id: { [Op.ne]: null }
        },
        raw: true
    });
    return gttOpenOrderList;
}
const fetchGttOpenOrderListByTickerIds = async (tickerIds) => {
    const gttOpenOrderList = await dd_orders.findAll({
        where: {
            order_status: "OPEN",
            order_trading_mode: "REAL",
            isDeletedOrders: false,
            order_ticker_id: tickerIds,
            broker_uid: null,
            broker_gtt_id: { [Op.ne]: null },
            order_follow_up: { [Op.ne]: "Cash_holding_order" }
        },
        raw: true
    });
    return gttOpenOrderList;
}

function adjustOrderPrice(orderObject) {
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
}
// reason :-  ladder ko  deactive ladder ,  again activbe , crate all oall  order


const handlePlaceOrderResponse = async (responseData, orderObject) => {
    if (responseData?.message == "SUCCESS" && orderObject) {
        orderObject.broker_order_id = responseData.data.orderid;
        orderObject.broker_uid = responseData.data.uniqueorderid;
        if (orderObject.order_status == "CANCELLED_BY_LADDER") {
            const updateOrderObject = {
                broker_order_id: orderObject.broker_order_id,
                broker_uid: orderObject.broker_uid,
                order_status: "OPEN"
            }
            await dd_orders.update(updateOrderObject, { where: { order_id: orderObject.order_id } });
        } else {
            const order = await dd_orders.create(orderObject);
            if (!orderObject.order_original_id) {
                await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
            }
            return responseData;
        }
    }
    return responseData;
}
const handlePlaceGTTOrderResponse = async (responseData, orderObject) => {
    if (responseData?.status == true) {
        if (orderObject) {
            orderObject.broker_gtt_id = responseData.data.id;
            if (orderObject.order_status == "CANCELLED_BY_LADDER") {
                const updateGttOrderObject = {
                    broker_gtt_id: orderObject.broker_gtt_id,
                    order_status: "OPEN",
                }
                await dd_orders.update(updateGttOrderObject, { where: { order_id: orderObject.order_id } });
            } else {
                const order = await dd_orders.create(orderObject);
                if (!orderObject.order_original_id) {
                    await dd_orders.update({ order_original_id: order.order_id }, { where: { order_id: order.order_id } });
                }
                return responseData;
            }
        }
        return responseData;
    } else {
        await handleAngelOneErrorStatus(responseData);
    }
    return responseData;
}

const validateRealTimePriceSocketForRealTrading = async (userId) => {
    const brokerDetails = await dd_broker.findOne({
        attributes: ["broker_name"],
        where: { reg_id: userId },
        raw: true
    });

    let flag = false
    if (brokerDetails) {
        if (brokerDetails.broker_name == "SHOONYA" && USE_REALTIME_WEBSOCKET_FOR_SHOONYA) {
            flag = true;
            return flag;
        }
        else if (brokerDetails.broker_name =="SHAREKHAN" && USE_REALTIME_WEBSOCKET_FOR_SHERKHAN) {
            flag = true;
            return flag;
        }
        
    }
    return flag;
}

module.exports = {
    fetchAllPreviousOrderCancelledByBroker,
    fetchOrderDetailsByBrokerOrderId,
    fetchLadderDetails,
    processOrders,
    handleAngelOneWebSocketOrderStatusError,
    fetchUserNormalOpenOrder,
    getUserIdsWithOpenOrders,
    createAngelOneGTTOrderObject,
    gttToLimitOrder,
    limitOrderToGtt,
    fetchGttOpenOrderList,
    fetchGttOpenOrderListByTickerIds,
    fetchOrderDetailsByBrokerGttOrderId,
    userSockets,
    userSocketConnecting,
    handleAngelOneErrorStatus,
    adjustOrderPrice,
    handlePlaceOrderResponse,
    handlePlaceGTTOrderResponse,
    reconnectTimers,         
    reconnectBackoff,
    HEARTBEAT_INTERVAL,
    validateRealTimePriceSocketForRealTrading
}