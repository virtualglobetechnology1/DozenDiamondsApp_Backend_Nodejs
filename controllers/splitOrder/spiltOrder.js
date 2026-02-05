const TradingService = require("../../broker/tradingService");
const { dd_broker } = require("../../models/broker/brokerModel");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_positions } = require("../../models/position/positionModels");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const { dd_user_account_details } = require("../../models/userAcount/userAccountModel");
const { create_user_activity } = require("../activity/activityMethods");
const { checkWithPrice } = require("../order/orderGenerationMethods");
const { cancelGTTRealOrder, cancelRealOrder, createRealCashHoldingOrder, createSellOrderTradeRelation, createBuyOrderTradeRelation } = require("../order/orderMethods");
const { handleLimitOrdersValidations } = require("../order/orderValidationMethods");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketService");

const handleSplitOrderCreationAndExecution = async () => {
    try {
        const positionList = await dd_positions.findAll({ where: { postn_position_status: "OPEN", postn_trading_mode: "REAL", isDeletedPosition: false }, raw: true })

        for (const position of positionList) {
            const userId = position.postn_user_id;
            try {
                const ladderList = await dd_ladders_implementation.findAll({
                    where: {
                        lad_user_id: userId,
                        lad_trading_mode: "REAL",
                        lad_status: "ACTIVE",
                        isDeleteLadImp: false,
                        lad_current_status: "CURRENT",
                        lad_position_id: position.postn_id
                    },
                    raw: true
                });
                if (userId == 1099) {
                    await spiltOrderCheckForEachPosition(userId, ladderList, position);
                }

            } catch (error) {
                await create_user_activity(
                    "Error from handleSplitOrderCreationAndExecution function",
                    userId,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null,
                    ""
                );

            }
        }

    } catch (error) {

    }
}

const spiltOrderCheckForEachPosition = async (userId, ladderList, position) => {
    try {
        const tickerId = position.postn_ticker_id;
        const exchange = position.postn_exchange;

        const brokerDetails = await dd_broker.findOne({ where: { reg_id: userId }, raw: true });
        const user = { broker: brokerDetails.broker_name, userId: userId }
        const tradingService = await TradingService.create(user);

        const customerHoldings = await tradingService.getCustomerPortfolioGetAllHoldings();
        const stockDetails = await dd_stock.findOne({
            attributes: ["previous_close", "stock_security_code"],
            where: { ticker_id: tickerId },
            raw: true,
        })

        const postnCurrQty = convertToUnits(position.postn_total_quantity);

        const oldClosedPrice = convertToCurrency(stockDetails.previous_close)
        let angeloneQty = null;
        let newAngeloneClosedPrice = null;
        if (customerHoldings && customerHoldings?.holdings && Array.isArray(customerHoldings?.holdings)) {
            for (const holding of customerHoldings?.holdings) {
                if (holding.symboltoken == stockDetails.stock_security_code) {
                    angeloneQty = convertToUnits(holding.quantity);
                    newAngeloneClosedPrice = convertToCurrency(holding.close);
                }
            }
        }

        if (angeloneQty != null && newAngeloneClosedPrice != null) {
            const splitRatioQty = angeloneQty / postnCurrQty; // ex: 200 / 100 = 2

            if (splitRatioQty != 1) {
                const flag = await checkIsAnyBuyOrderExecuted(user, stockDetails.stock_security_code);
                if (!flag) {
                    let totalExtraCashGenerated = 0;
                    let totalCashNeeded = 0;
                    let totalCashLeft = 0;
                    let diffOldAndNewExtraCash = 0;
                    let diffOldAndNewCashNeeded = 0;
                    const newLadderList = []
                    for (const ladderDetails of ladderList) {
                        await cancelAllTheOrder(ladderDetails);
                        await deleteDeactivateAndChangeStatusOfLadderToModified(ladderDetails);
                        const modifiedLadderValues = calculateNewLadderParametersForSplitOrder(ladderDetails, splitRatioQty);
                        totalCashNeeded += convertToCurrency(modifiedLadderValues.cn);
                        totalExtraCashGenerated += convertToCurrency(modifiedLadderValues.cumulativeExtraCash);
                        totalCashLeft += convertToCurrency(modifiedLadderValues.ladCashLeft);
                        const newLadder = await createNewLadder(modifiedLadderValues, ladderDetails, splitRatioQty);
                        newLadderList.push(newLadder);
                        const { newTrades, recentTradeId } = await createNewTrades(ladderDetails, newLadder, splitRatioQty);
                        await dd_trades.update({ isDeleteTrade: true }, { where: { trade_ladder_id: ladderDetails.lad_id } });
                        await updateRecentTradeIdInLadder(recentTradeId, newLadder);

                        diffOldAndNewExtraCash += convertToCurrency(ladderDetails.lad_extra_cash_generated) - convertToCurrency(newLadder.lad_extra_cash_generated);
                        diffOldAndNewCashNeeded += convertToCurrency(ladderDetails.lad_cash_needed) - convertToCurrency(newLadder.lad_cash_needed);

                    }
                    const positionUpdateObj = {
                        totalCashNeeded: totalCashNeeded,
                        totalExtraCashGenerated: totalExtraCashGenerated,
                        totalCashLeft: totalCashLeft
                    }
                    const updatedPosition = await updatePosition(position, splitRatioQty, positionUpdateObj);

                    const accountUpdateObj = {
                        extraCash: diffOldAndNewExtraCash,
                        cashNeeded: diffOldAndNewCashNeeded,
                    }

                    const updatedAccountValues = await updateAccountValues(userId, accountUpdateObj);
                    for (const newLadder of newLadderList) {
                        try {
                            await createBuySellOrder(newLadder)
                        } catch (error) {
                            await create_user_activity(
                                "Error in creating buy or sell order",
                                userId,
                                null,
                                { error: error.message },
                                "Logging Bugs",
                                4,
                                null,
                                ""
                            );
                        }
                    }

                }
            }

        }




    } catch (error) {
        console.log("ERROR", error);

        throw error;
    }
}

function adjustPriceBaseOnTickSize(price, exchange) {
    const orderPrice = convertToCurrency(price);
    let tickSize = 0;
    let minPrice = null;
    let maxPrice = null;

    if (exchange === "NSE") {
        if (orderPrice < 250) tickSize = 0.01;
        else if (orderPrice < 1000) tickSize = 0.05;
        else if (orderPrice < 5000) tickSize = 0.10;
        else if (orderPrice < 10000) tickSize = 0.50;
        else if (orderPrice < 20000) tickSize = 1.00;
        else tickSize = 5.00;
    } else if (exchange === "BSE") {
        tickSize = orderPrice < 100 ? 0.01 : 0.05;
    }

    if (tickSize > 0) {
        let remainder = (orderPrice % tickSize).toFixed(2);
        remainder = convertToCurrency(remainder);

        if (remainder != tickSize) {
            minPrice = (orderPrice - remainder).toFixed(2);
        } else if (remainder != 0) {
            maxPrice = (orderPrice + (tickSize - remainder)).toFixed(2);
        }
    }

    return { minPrice, maxPrice };
}

const checkIsAnyBuyOrderExecuted = async (user, symboltoken) => {
    try {
        const tradingService = await TradingService.create(user);
        const orderBook = await tradingService.getOrderBook();
        let isAnyOrderExecuted = false;

        if (orderBook && orderBook?.status == true && Array.isArray(orderBook?.data)) {
            for (const order of orderBook.data) {
                if (symboltoken == order.symboltoken) {
                    isAnyOrderExecuted = true;
                }
            }
        }
        return isAnyOrderExecuted;

    } catch (error) {
        throw error;
    }
}

const cancelAllTheOrder = async (ladderDetails) => {
    try {
        const openOrderList = await dd_orders.findAll({ where: { order_status: "OPEN", order_ladder_id: ladderDetails.lad_id }, raw: true });
        for (const openOrder of openOrderList) {
            try {
                if (openOrder.broker_gtt_id) {
                    await cancelGTTRealOrder(openOrder);
                } else {
                    await cancelRealOrder(openOrder);
                }
            } catch (error) {
                console.log("error in cancelling order");
                await create_user_activity(
                    "Error from cancelAllTheOrder function",
                    openOrder.order_user_id,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null,
                    ""
                );
            }
        }

    } catch (error) {
        throw error;
    }
}

const deleteDeactivateAndChangeStatusOfLadderToModified = async (ladderDetails) => {
    try {
        const time = new Date();
        await dd_ladders_implementation.update(
            {
                lad_deleted: 1, lad_status: "INACTIVE", lad_current_status: "MODIFIED",
                lad_inactivate_time: time, lad_delete_time: time
            },
            { where: { lad_id: ladderDetails.lad_id } }
        );
    } catch (error) {
        throw error;
    }
}
const calculateNewLadderParametersForSplitOrder = (ladderDetails, splitRatioQty) => {
    try {
        const P01 = convertToCurrency((convertToCurrency(ladderDetails.lad_last_trade_order_price) / splitRatioQty).toFixed(2));
        const qNew = convertToUnits(ladderDetails.lad_current_quantity) * splitRatioQty;
        const sNew = convertToCurrency((convertToCurrency(ladderDetails.lad_step_size) / splitRatioQty).toFixed(2));
        const dNew = convertToUnits(ladderDetails.lad_default_buy_sell_quantity) * splitRatioQty;
        const tNew = convertToCurrency(ladderDetails.lad_target_price) / splitRatioQty;
        const k = convertToCurrency(ladderDetails.target_price_multiplier) / splitRatioQty;
        const i = convertToUnits(ladderDetails.lad_current_quantity) * splitRatioQty;
        const cumulativeCashGain = convertToCurrency(ladderDetails.lad_cash_gain);
        const fapp = convertToCurrency((ladderDetails.future_stock_to_buy / splitRatioQty).toFixed(6));
        const stockToBuy = convertToCurrency((P01 * dNew / sNew).toFixed(6));
        const cn = convertToCurrency((fapp * stockToBuy).toFixed(4));
        const ladCashLeft = convertToCurrency(ladderDetails.lad_cash_allocated) + cumulativeCashGain;
        const cumulativeExtraCash = ladCashLeft - cn;
        const nb = P01 / sNew;
        const na = (tNew - P01) / sNew;

        return {
            P01,
            qNew,
            sNew,
            dNew,
            tNew,
            k,
            i,
            cumulativeCashGain,
            fapp,
            stockToBuy,
            cn,
            ladCashLeft,
            cumulativeExtraCash,
            nb,
            na
        }

    } catch (error) {
        throw error;
    }
}
const createNewLadder = async (modifiedLadderValues, ladderDetails, splitRatioQty) => {
    try {
        // modifiedLadderValues, ladderDetails
        const ladderObj = {
            lad_user_id: ladderDetails.lad_user_id,
            lad_definition_id: ladderDetails.lad_definition_id,
            lad_position_id: ladderDetails.lad_position_id,
            lad_ticker: ladderDetails.lad_ticker,
            lad_name: ladderDetails.lad_name,
            lad_status: ladderDetails.lad_status,
            lad_ticker_id: ladderDetails.lad_ticker_id,
            lad_exchange: ladderDetails.lad_exchange,
            lad_trading_mode: ladderDetails.lad_trading_mode,
            lad_cash_allocated: ladderDetails.lad_cash_allocated,
            lad_step_size: modifiedLadderValues.sNew,
            lad_cash_gain: ladderDetails.lad_cash_gain,
            lad_cash_assigned: ladderDetails.lad_cash_assigned,
            lad_cash_left: modifiedLadderValues.ladCashLeft,
            lad_last_trade_price: convertToCurrency((convertToCurrency(ladderDetails.lad_last_trade_price) / splitRatioQty).toFixed(2)),
            lad_last_trade_order_price: modifiedLadderValues.P01,
            lad_minimum_price: ladderDetails.lad_minimum_price,
            lad_extra_cash_generated: modifiedLadderValues.cumulativeExtraCashGenerated,
            lad_realized_profit: ladderDetails.lad_realized_profit,
            lad_initial_buy_quantity: modifiedLadderValues.i,
            lad_default_buy_sell_quantity: modifiedLadderValues.dNew,
            lad_target_price: modifiedLadderValues.tNew,
            lad_num_of_steps_above: modifiedLadderValues.na,
            lad_num_of_steps_below: modifiedLadderValues.nb,
            lad_cash_needed: modifiedLadderValues.cn,
            lad_initial_buy_price: modifiedLadderValues.P01,
            target_price_multiplier: modifiedLadderValues.k,
            lad_current_quantity: modifiedLadderValues.qNew,
            lad_initial_buy_executed: ladderDetails.lad_initial_buy_executed,
            lad_unsold_stock_cash_gain: ladderDetails.lad_unsold_stock_cash_gain,
            lad_recent_trade_id: ladderDetails.lad_recent_trade_id,
            lad_reinvest_extra_cash: ladderDetails.lad_reinvest_extra_cash,
            lad_deleted: ladderDetails.lad_deleted,
            time_to_recover_investment_in_years: ladderDetails.time_to_recover_investment_in_years,
            time_to_recover_losses_in_days: ladderDetails.time_to_recover_losses_in_days,
            no_of_trades_per_month: ladderDetails.no_of_trades_per_month,
            amount_already_recovered: ladderDetails.amount_already_recovered,
            lad_executed_orders: ladderDetails.lad_executed_orders,
            lad_open_orders: ladderDetails.lad_open_orders,
            continue_trading_after_hitting_target_price: ladderDetails.continue_trading_after_hitting_target_price,
            lad_recent_order_id: ladderDetails.lad_recent_order_id,
            merged_with_lad_ids: ladderDetails.merged_with_lad_ids,
            no_of_orders: ladderDetails.no_of_orders,
            recent_run: ladderDetails.recent_run,
            lad_initial_order_executed_time: ladderDetails.lad_initial_order_executed_time,
            total_tax_cost: ladderDetails.total_tax_cost,
            actual_brokerage_cost: ladderDetails.actual_brokerage_cost,
            future_stock_to_buy: modifiedLadderValues.stockToBuy,
            lad_current_status: "CURRENT",
        }

        const newLadder = await dd_ladders_implementation.create(ladderObj);

        return newLadder;

    } catch (error) {
        throw error;
    }
}

const createNewTrades = async (ladderDetails, newLadder, splitRatioQty) => {
    try {
        const tradeList = await dd_trades.findAll({
            attributes: { exclude: ["trade_id", "timezone", "createdAt", "updatedAt"] },
            where: { trade_ladder_id: ladderDetails.lad_id, isDeleteTrade: false },
            raw: true,
        })

        let recentTradeId = null;

        for (const trade of tradeList) {
            trade.trade_ladder_id = newLadder.lad_id;
            trade.trade_total_units = convertToUnits(trade.trade_total_units) * splitRatioQty;
            trade.trade_unsettled_trade_units = convertToUnits(trade.trade_unsettled_trade_units) * splitRatioQty;
            trade.trade_execution_price = convertToCurrency((-convertToCurrency(trade.trade_cash_gain) / trade.trade_total_units).toFixed(2));
            trade.trade_settled_trade_units = convertToUnits(trade.trade_settled_trade_units) * splitRatioQty;
            const newTrade = await dd_trades.create(trade);
            if (newLadder.lad_recent_trade_id == trade.trade_id) {
                recentTradeId = newTrade.trade_id;
            }
        }

        const newTrades = await dd_trades.findAll({ where: { trade_ladder_id: newLadder.lad_id, isDeleteTrade: false }, raw: true });
        return { newTrades, recentTradeId };
    } catch (error) {
        throw error;
    }
}
const updateRecentTradeIdInLadder = async (recentTradeId, newLadder) => {
    try {
        await dd_ladders_implementation.update({ lad_recent_trade_id: recentTradeId }, { where: { lad_id: newLadder.lad_id } });
    } catch (error) {
        throw error;
    }
}

const updatePosition = async (position, splitRatioQty, positionObj) => {
    try {
        const postnUpdateObj = {}
        postnUpdateObj.postn_total_quantity = convertToUnits(position.postn_total_quantity) * splitRatioQty;
        postnUpdateObj.postn_cash_needed = positionObj.totalCashNeeded;
        postnUpdateObj.postn_extra_cash_generated = positionObj.totalExtraCashGenerated;
        postnUpdateObj.postn_cash_left = positionObj.totalCashLeft;
        postnUpdateObj.postn_last_executed_price = convertToCurrency((convertToCurrency(position.postn_last_executed_price) / splitRatioQty).toFixed(2));
        const cumulativeCharges = convertToCurrency(position.total_tax_cost) + convertToCurrency(position.actual_brokerage_cost);
        const cashSpent = cumulativeCharges - convertToCurrency(position.postn_cash_gain);
        postnUpdateObj.postn_average_purchase_price = cashSpent / convertToUnits(position.postn_total_quantity);

        await dd_positions.update(postnUpdateObj, { where: { postn_id: position.postn_id } });

        const updatedPosition = await dd_positions.findByPk(position.postn_id, { raw: true });
        return updatedPosition;

    } catch (error) {
        throw error;
    }
}

const updateAccountValues = async (userId, accountObj) => {
    try {
        const account = await dd_user_account_details.findOne({ where: { account_user_id: userId, account_trading_mode: "REAL", isAccountDetailsDeleted: false }, raw: true })

        const updateAccountObj = {}
        updateAccountObj.account_extra_cash_generated = convertToCurrency(account.account_extra_cash_generated) - convertToCurrency(accountObj.extraCash);
        updateAccountObj.account_extra_cash_left = updateAccountObj.account_extra_cash_generated - convertToCurrency(account.account_cash_withdrawn);
        updateAccountObj.account_cash_needed_for_active_ladders = convertToCurrency(account.account_cash_needed_for_active_ladders) - convertToCurrency(accountObj.cashNeeded);
        updateAccountObj.account_cash_for_new_ladders = convertToCurrency(account.account_unallocated_cash) + convertToCurrency(updateAccountObj.account_extra_cash_generated);

        await dd_user_account_details.update(updateAccountObj, { where: { account_id: account.account_id } });

    } catch (error) {
        throw error;
    }
}

const createBuySellOrder = async (newLadder) => {
    try {
        const latestTrade = await dd_trades.findOne({
            where: {
                trade_ladder_id: newLadder.lad_id,
                trade_status: "UNSETTLED",
            },
            order: [["createdAt", "DESC"]],
            raw: true,
        });

        const s = convertToCurrency(newLadder.lad_step_size);
        const d = convertToCurrency(newLadder.lad_default_buy_sell_quantity);

        const ladderDetails = newLadder;
        const ladderDefaultBuySellQty = d;
        const ladderStepSize = s;
        const p01 = convertToCurrency(newLadder.lad_initial_buy_price);

        const orderBaseData = {
            order_ladder_name: ladderDetails.lad_name,
            order_status: "OPEN",
            order_user_id: newLadder.lad_user_id,
            order_position_id: ladderDetails.lad_position_id,
            order_ladder_id: ladderDetails.lad_id,
            order_automated: 1,
            order_trading_mode: ladderDetails.lad_trading_mode,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: ladderDetails.lad_exchange,
            order_ticker_id: ladderDetails.lad_ticker_id,
            order_stock_name: ladderDetails.lad_ticker,
            previous_ladder_order_id: null,
            cumulative_executed_orders: 0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
        };

        const sellOrderData = {
            ...orderBaseData,
            order_type: "SELL",
            order_units: -ladderDefaultBuySellQty,
            order_open_price: convertToCurrency(p01) + convertToCurrency(ladderStepSize),
        };
        const buyOrderData = {
            ...orderBaseData,
            order_type: "BUY",
            order_units: ladderDefaultBuySellQty,
            order_open_price:
                convertToCurrency(p01) - convertToCurrency(ladderStepSize),
        };

        const previousTradeId = latestTrade.trade_id;
        const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
            cashHoldingOrder(
                convertToCurrency(newLadder.lad_cash_needed),
                convertToCurrency(newLadder.lad_initial_buy_price)
            );
        const buyHoldingOrderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: newLadder.lad_name,
            order_user_id: id,
            order_position_id: newLadder.lad_position_id,
            order_ladder_id: newLadder.lad_id,
            order_automated: 1,
            order_open_price: actualLowerBuyOrderPrice,
            order_trading_mode: newLadder.lad_trading_mode,
            order_units: unitsToBuyAtLowerPrice,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: newLadder.lad_exchange,
            order_ticker_id: newLadder.lad_ticker_id,
            order_stock_name: newLadder.lad_ticker,
            previous_ladder_order_id: null,
            order_follow_up: "Cash_holding_order",
            cumulative_executed_orders: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
        };

        await createRealCashHoldingOrder(buyHoldingOrderObject);

        const sellOrderPlaced = await createRealTradingOrder(sellOrderData);
        await createSellOrderTradeRelation(
            sellOrderPlaced,
            ladderDetails,
            previousTradeId,
            ""
        );
        const buyOrderPlaced = await createRealTradingOrder(buyOrderData);
        await createBuyOrderTradeRelation(
            buyOrderPlaced,
            ladderDetails,
            previousTradeId,
            ""
        );
        if (buyOrderPlaced?.status) {
            let type = `Open Order`;
            let jsonData = {};
            jsonData.sell_entry = convertToCurrency(
                sellOrderPlaced.createOrderList[0].order_open_price
            );
            jsonData.sellQuantity = convertToUnits(
                sellOrderPlaced.createOrderList[0].order_units
            );
            await create_user_activity(
                `${sellOrderPlaced.createOrderList[0].order_stock_name} (${sellOrderPlaced.createOrderList[0].order_exchange}) Sell Order Created. ${sellOrderPlaced.createOrderList[0].order_id}`,
                sellOrderPlaced.createOrderList[0].order_user_id,
                sellOrderPlaced.createOrderList[0].order_ladder_id,
                jsonData,
                type,
                1,
                null,
                ""
            );
            type = `Open Order`;
            jsonData = {};
            jsonData.buy_entry = convertToCurrency(
                buyOrderPlaced.createOrderList[0].order_open_price
            );
            jsonData.buyQuantity = convertToUnits(
                buyOrderPlaced.createOrderList[0].order_units
            );
            await create_user_activity(
                `${buyOrderPlaced.createOrderList[0].order_stock_name} (${buyOrderPlaced.createOrderList[0].order_exchange}) Buy Order Created. ${buyOrderPlaced.createOrderList[0].order_id}`,
                buyOrderPlaced.createOrderList[0].order_user_id,
                buyOrderPlaced.createOrderList[0].order_ladder_id,
                jsonData,
                type,
                1,
                null,
                ""
            );

            await create_user_activity(
                `Ladder ${ladderDetails.lad_id} step size updated to ${ladderStepSize}.`,
                newLadder.lad_user_id,
                ladderDetails.lad_position_id,
                {},
                "Ladder Update",
                5,
                null,
                ""
            );
        }

        console.log("Donde BUY sell order");

    } catch (error) {
        throw error;
    }
}


module.exports = {
    handleSplitOrderCreationAndExecution,
    createBuySellOrder,
    calculateNewLadderParametersForSplitOrder,
    createNewTrades,
    deleteDeactivateAndChangeStatusOfLadderToModified,
    updateRecentTradeIdInLadder
}