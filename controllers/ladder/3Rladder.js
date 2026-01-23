const { Op } = require("sequelize");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const { Stm } = require("../../util/strategies/Stm");
const { successResponse, errorResponse, BadRequestError, NotFoundError } = require("../errorhandler/responseHandler");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const { handleLimitOrders, cancelRealOrder, cancelGTTRealOrder, cancelSimulatedOrder, createBuyOrderTradeRelation, createSellOrderTradeRelation } = require("../order/orderMethods");
const { handleLimitOrdersValidations } = require("../order/orderValidationMethods");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");

const getLadderConfigFromDB = async (ladderId, userId) => {
    const ladderConfig = await dd_ladders_implementation.findByPk(ladderId, { attributes: ["lad_step_size", "lad_default_buy_sell_quantity", "lad_initial_buy_quantity", "lad_current_quantity"] });
    if (!ladderConfig) {
        throw new Error('Ladder configuration not found');
    }
    return ladderConfig;
};

const restoreLadder = async (req, res) => {
    try {
        const { ladder_id } = req.body;
        const { userId } = req;
        // fetch ladder configuration from database
        if (ladder_id === undefined) {
            return errorResponse(res, 'Ladder ID is required', req.url);
        }
        const ladderConfig = await getLadderConfigFromDB(ladder_id, userId);

        // ladder configuration parameters
        const stepSize = ladderConfig.lad_step_size;
        const defaultQuantity = ladderConfig.lad_default_buy_sell_quantity;
        const initialBuyQuantity = ladderConfig.lad_initial_buy_quantity;
        const currentQuantity = ladderConfig.lad_current_quantity;

        const allOpenOrders = await dd_orders.findAll({ attributes: ["order_id"], where: { order_ladder_id: ladder_id, order_status: 'open', isDeletedOrders: 0 } });
        // delete all the orders associated with the ladder
        for (const order of allOpenOrders) {
            const cancelOrders = await dd_orders.update(
                { order_status: 'CANCELED' },
                { where: { order_id: order.order_id } }
            );

            // here cancel orders in broker as well
        }
        // create new orders based on the ladder configuration
        const lastClosedOrder = await dd_orders.findOne({
            attributes: ["order_open_price"],
            where: { order_ladder_id: ladder_id, order_status: 'CLOSED' },
            order: [['order_id', 'DESC']],
            raw: true
        });
        const buyOrders = {
            order_open_price: lastClosedOrder ? (parseFloat(lastClosedOrder.order_open_price) - stepSize) : 100.00,
            order_type: 'BUY',
            order_status: 'OPEN',
            order_user_id: userId,
            order_units: defaultQuantity
        };
        const sellOrders = {
            order_open_price: lastClosedOrder ? (parseFloat(lastClosedOrder.order_open_price) + stepSize) : 100.00,
            order_type: 'SELL',
            order_status: 'OPEN',
            order_user_id: userId,
            order_units: defaultQuantity
        };
        await dd_orders.bulkCreate([buyOrders, sellOrders]);
        await successResponse(res, 200, 'Ladder restored successfully', {});
    } catch (error) {
        console.error('Error restoring ladder:', error);
        await errorResponse(res, 'Internal server error', req.url);
    }
};

const reconcileLadder = async (req, res) => {
    try {
        console.log("Reconcile Ladder Called");
        const { ladder_id } = req.body;
        if (!ladder_id) {
            throw new BadRequestError("ladder_id is required");
        }

        const ladder = await dd_ladders_implementation.findByPk(ladder_id, { raw: true });
        if (!ladder) {
            throw new NotFoundError("ladder not found");
        }
        if(ladder.lad_trading_mode == "REAL"){
            await syncOrderBookWithDDOrders()
        }

        successResponse(res, 200, 'Ladder reconciled successfully', {});
    } catch (error) {
        console.error('Error reconciling ladder:', error);
        errorResponse(res, 'Internal server error', req.url);
    }
};

const refreshLadder = async (req, res) => {
    try {
        console.log("Refresh Ladder Called");
        const { ladder_id } = req.body;
        if (!ladder_id) {
            throw new BadRequestError("ladder_id is required");
        }

        const ladder = await dd_ladders_implementation.findByPk(ladder_id, { raw: true });
        const tradingMode = ladder.lad_trading_mode;
        if (tradingMode == "REALTIME-PAPER" || tradingMode == "REAL") {
            // cancel all the open orders
            await cancelAllOpenOrderOfLadder(ladder);
            const lastExecutedOrder = await getLastExecutedOrder(ladder_id);
            const previousTradeId = await getPreviousTradeId(ladder_id);
            const ladderQuantity = convertToUnits(ladder.lad_current_quantity);
            const ladderStepSize = convertToCurrency(ladder.lad_step_size);
            const ladderDefaultBuySellQty = convertToUnits(ladder.lad_default_buy_sell_quantity);

            const { sellPrice, sellQty, buyPrice, buyQty } = await getBuySellOrderPriceAndUnits(ladder, lastExecutedOrder);

            const stm = new Stm();
            const result = stm.checkWithPrice(
                convertToCurrency(lastExecutedOrder.order_execution_price),
                ladderQuantity,
                sellPrice,
                buyPrice,
                Math.abs(sellQty),
                buyQty,
                ladderStepSize,
                ladderDefaultBuySellQty
            );

            if (result[4] == true) {
                const limitOrderBuyPrice = result[2];
                const limitOrderBuyQty = result[3];
                const limitOrderSellPrice = result[0];
                const limitOrderSellQty = result[1];

                const orderValidationDetails = await handleLimitOrdersValidations(
                    lastExecutedOrder.order_id,
                    lastExecutedOrder.order_user_id,
                    limitOrderBuyPrice,
                    limitOrderBuyQty,
                    limitOrderSellPrice,
                    limitOrderSellQty,
                );

                await handleLimitOrders(
                    lastExecutedOrder.order_id,
                    lastExecutedOrder.order_user_id,
                    previousTradeId,
                    limitOrderBuyPrice,
                    limitOrderBuyQty,
                    limitOrderSellPrice,
                    limitOrderSellQty,
                    orderValidationDetails.tradesToSettle,
                );
            }

        } else {
            throw new BadRequestError("Refresh ladder only for real-time paper and real trading mode");
        }

        successResponse(res, 200, 'Ladder refreshed successfully', {});
    } catch (error) {
        console.error('Error refreshing ladder:', error);
        errorResponse(res, error?.message, req.url);
    }
};


const cancelAllOpenOrderOfLadder = async (ladder) => {
    const ladderId = ladder.lad_id;
    const openOrdersList = await dd_orders.findAll({
        where: {
            order_status: "OPEN",
            order_ladder_id: ladderId,
            isDeletedOrders: false,
            order_follow_up: { [Op.ne]: "Cash_holding_order" },
        }
    });

    if (ladder.lad_trading_mode == "REAL") {
        for (const order of openOrdersList) {
            if (order.broker_gtt_id) {
                await cancelGTTRealOrder(order);
            } else {
                await cancelRealOrder(order);
            }
        }
    } else {
        for (const order of openOrdersList) {
            await cancelSimulatedOrder(order.order_id);
        }
    }

}
const getLastExecutedOrder = async (ladderId) => {
    const lastExecutedOrder = await dd_orders.findOne({
        where: {
            order_ladder_id: ladderId,
            order_status: "CLOSED",
            isDeletedOrders: false,
        },
        raw: true,
        order: [["createdAt", "DESC"]],
    });
    return lastExecutedOrder;
}
const getPreviousTradeId = async (ladderId) => {
    const previousTrade = await dd_trades.findOne({
        where: {
            trade_ladder_id: ladderId,
            trade_status: "UNSETTLED",
            trade_type: "BUY",
        },
        raw: true,
        order: [["trade_id", "DESC"]], // Order by trade_id in descending order to get the latest one
    });
    return previousTrade?.trade_id || null;
}
const getBuySellOrderPriceAndUnits = async (ladder, lastExecutedOrder) => {
    let sellPrice = null;
    let buyPrice = null;
    let sellQty = null;
    let buyQty = null;
    if (lastExecutedOrder.order_type == "BUY") {
        buyPrice = convertToCurrency(lastExecutedOrder.order_open_price);
        buyQty = convertToUnits(lastExecutedOrder.order_units);
        const correspondingOrder = await dd_orders.findOne({
            where: {
                order_type: "SELL",
                order_id: { [Op.ne]: lastExecutedOrder.order_id },
                previous_ladder_order_id: lastExecutedOrder.previous_ladder_order_id,
                order_ladder_id: ladder.lad_id,
                order_status: "CANCELED",
                isDeletedOrders: false,
                order_follow_up: { [Op.ne]: "Cash_holding_order" },
            },
            raw: true,
            order: [["createdAt", "DESC"]],
        });

        if (correspondingOrder) {
            sellPrice = convertToCurrency(correspondingOrder.order_open_price);
            sellQty = convertToUnits(correspondingOrder.order_units);
        }

    } else {
        sellPrice = convertToCurrency(lastExecutedOrder.order_open_price);
        sellQty = convertToUnits(lastExecutedOrder.order_units);

        const correspondingOrder = await dd_orders.findOne({
            where: {
                order_type: "BUY",
                order_id: { [Op.ne]: lastExecutedOrder.order_id },
                previous_ladder_order_id: lastExecutedOrder.previous_ladder_order_id,
                order_ladder_id: ladder.lad_id,
                order_status: "CANCELED",
                isDeletedOrders: false,
                order_follow_up: { [Op.ne]: "Cash_holding_order" },
            },
            raw: true,
            order: [["createdAt", "DESC"]],
        });

        if (correspondingOrder) {
            buyPrice = convertToCurrency(correspondingOrder.order_open_price);
            buyQty = convertToUnits(correspondingOrder.order_units);
        }
    }

    return {
        sellPrice, sellQty, buyPrice, buyQty
    }
}
const syncOrderBookWithDDOrders = async (ladder) => {
    const userId = ladder.lad_user_id;
    const user = { userId: userId };
    const TradingService = require("../../broker/tradingService");
    const traTradingService = await TradingService.create(user);
    const orderBookDetails = await traTradingService.getOrderBook(userId);

    const orderBook = filterOrderBookBasedOnSymbolToken(orderBookDetails, ladder);
    if (!orderBook?.data && !Array.isArray(orderBook?.data)) return;

    const orderList = await dd_orders.findAll({
        where: {
            order_ladder_id: ladder.lad_id,
            order_status: { [Op.ne]: "CANCELLED_BY_BROKER" },
            order_follow_up: { [Op.ne]: "Cash_holding_order" },
            order_cancelled_by_broker: "NO",
            isDeletedOrders: false,
        }
    });

    const orderSet = new Set();
    const openOrderSet = new Set();
    const executedOrderSet = new Set();
    for (const order of orderList) {
        orderSet.add(String(order.broker_uid));
    }

    for (const ob of orderBook.data) {
        if (ob.status == "complete" || ob.orderstatus == "complete") {
            if (!orderSet.has(String(ob.uniqueorderid))) {
                executedOrderSet.add(ob.uniqueorderid);
            }
        }
        else if (ob.status == "open" || ob.orderstatus == "open") {
            if (!orderSet.has(String(ob.uniqueorderid))) {
                openOrderSet.add(ob.uniqueorderid);
            }
        }
    }

    for (const ob of openOrderSet) {
        const orderParameter = {
            order_open_price: price,
            order_units: ob.transactiontype == "BUY" ? convertToUnits(ob.quantity) : -convertToUnits(ob.quantity)
        }
        const orderObject = createOrderObject(ladder, ob.transactiontype, orderParameter);
        const previousTradeId = await getPreviousTradeId(ladder.lad_id);
        if (orderObject.order_type == "BUY") {
            const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketService");
            const orderDetails = createRealTradingOrder(orderObject);
            await createBuyOrderTradeRelation(orderDetails, ladder, previousTradeId);
        } else {
            const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketService");
            const orderDetails = createRealTradingOrder(orderObject);
            await createSellOrderTradeRelation(orderDetails, ladder, previousTradeId);
        }
    }
    for (const ob of executedOrderSet) {
        const orderParameter = {
            order_open_price: price,
            order_units: ob.transactiontype == "BUY" ? convertToUnits(ob.quantity) : -convertToUnits(ob.quantity)
        }
        const orderObject = createOrderObject(ladder, ob.transactiontype, orderParameter);
        const previousTradeId = await getPreviousTradeId(ladder.lad_id);
        if (orderObject.order_type == "BUY") {
            const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketService");
            const orderDetails = createRealTradingOrder(orderObject);
            await createBuyOrderTradeRelation(orderDetails, ladder, previousTradeId);
        } else {
            const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketService");
            const orderDetails = createRealTradingOrder(orderObject);
            await createSellOrderTradeRelation(orderDetails, ladder, previousTradeId);
        }
    }
}

const filterOrderBookBasedOnSymbolToken = async (orderBookDetails, ladder) => {
    const stockDetails = await dd_ticker_list.findOne({
        where: { ticker_id: ladder.lad_ticker_id },
        raw: true,
    });

    if (!stockDetails || !Array.isArray(orderBookDetails?.data)) return [];
    return orderBookDetails.data.filter(
        ob => String(ob.symboltoken) === String(stockDetails.ticker_security_code)
    );
}

const createOrderObject = (ladder, order_type, orderDetails) => {
    let orderObject = {}
    if (order_type == "BUY") {
        orderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: ladder.lad_name,
            order_user_id: ladder.lad_user_id,
            order_position_id: ladder.lad_position_id,
            order_ladder_id: ladder.lad_id,
            order_automated: 1,
            order_open_price: orderDetails.order_open_price,
            order_trading_mode: ladder.lad_trading_mode,
            order_units: orderDetails.order_units,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: ladder.lad_exchange,
            order_ticker_id: ladder.lad_ticker_id,
            order_stock_name: ladder.lad_ticker,
            previous_ladder_order_id: ladder.lad_recent_order_id || null,
            cumulative_executed_orders: 0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
        };
    } else {
        orderObject = {
            order_type: "SELL",
            order_status: "OPEN",
            order_ladder_name: ladder.lad_name,
            order_user_id: ladder.lad_user_id,
            order_position_id: ladder.lad_position_id,
            order_ladder_id: ladder.lad_id,
            order_automated: 1,
            order_open_price: orderDetails.order_open_price,
            order_trading_mode: ladder.lad_trading_mode,
            order_units: orderDetails.order_units,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: ladder.lad_exchange,
            order_ticker_id: ladder.lad_ticker_id,
            order_stock_name: ladder.lad_ticker,
            previous_ladder_order_id: ladder.lad_recent_order_id || null,
            cumulative_executed_orders: 0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
        };
    }

    return orderObject;
}


module.exports = {
    restoreLadder,
    reconcileLadder,
    refreshLadder
};