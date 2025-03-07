const { dd_ladders_implementation } = require("../../../models/ladder/ladderModels");
const { dd_orders } = require("../../../models/order/orderModel");
const { AuthorizationError, InternalServerError } = require("../../errorhandler/responseHandler");

const fetchAllPreviousOrderCancelledByBroker = async () => {
    const ordersCancelByBroker = await dd_orders.findAll({
        where: {
            order_status: ["CANCELLED_BY_BROKER"],
            order_trading_mode: "REAL",
            order_cancelled_by_broker: "YES",
            isDeletedOrders: false,
        },
        raw: true
    });
    const cancelAndClosedOrders = await dd_orders.findAll({
        where: {
            order_status: ["CANCELED", "CLOSED"],
            order_trading_mode: "REAL",
            isDeletedOrders: false,
        },
        raw: true
    });

    const cancelAndClosedOrders_set = new Set(cancelAndClosedOrders.map((order) => order.order_id));

    const recreateOrderList = ordersCancelByBroker.filter(order => !cancelAndClosedOrders_set.has(order.order_id))

    const filteredOrders = {}
    recreateOrderList.reduce((acc, order) => {
        if (!acc[order.order_original_id]) {
            acc[order.order_original_id] = 1
            if (filteredOrders[order.order_ticker_id]) {
                filteredOrders[order.order_ticker_id].push(order);
            } else {
                filteredOrders[order.order_ticker_id] = [order];
            }
        }
        return acc;
    }, {});

    return filteredOrders;
}

async function fetchOrderDetailsByBrokerOrderId(brokerOrderId) {
    return dd_orders.findOne({ where: { broker_order_id: brokerOrderId }, raw: true });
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
                    order_original_id: order.order_original_id
                };

                await createRealTradingOrder(orderObject);
            } catch (error) {
                console.log("error in processOrders", error);
            }
        }
    } catch (error) {
        throw error;
    }
};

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

const fetchUserOpenOrder = async (user_id, trading_mode) => {
    return await dd_orders.findAll({ where: { order_user_id: user_id, order_status: "OPEN", isDeletedOrders: false, order_trading_mode: trading_mode }, raw: true });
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


module.exports = {
    fetchAllPreviousOrderCancelledByBroker,
    fetchOrderDetailsByBrokerOrderId,
    fetchLadderDetails,
    processOrders,
    handleAngelOneWebSocketOrderStatusError,
    fetchUserOpenOrder,
    getUserIdsWithOpenOrders
}