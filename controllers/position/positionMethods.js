const { dd_ladders_implementation } = require("../../models/ladder/ladderModels")
const { dd_orders } = require("../../models/order/orderModel")
const { dd_positions } = require("../../models/position/positionModels")
const { dd_trades } = require("../../models/trade/tradeModels")
const { errorResponse } = require("../errorhandler/responseHandler")
const { convertToCurrency, convertToUnits } = require("../reuse/conversion")
const { updateLadderRelationParameters } = require("../ladder/ladderUpdateMethods")
const { updateOrderRelationParameters } = require("../order/orderUpdateMethods")


const { updateOrdersTradeRelationParameters } = require("../orderTrade/orderTradeMethods")
const { dd_recent_run } = require("../../models/recentRun/recentRunModel")
const { dd_user_configurations } = require("../../util/associations")
const { create_user_activity } = require("../activity/activityMethods")
const { dd_user_stock } = require("../../models/stock/userStocksModel")
const { dd_stock } = require("../../models/stock/stockModel")


const getPositionValueRequiredParameterList = async (userId) => {

    try {
        const tradingMode = await dd_user_configurations.findOne({ attributes: ["trading_mode"], where: { reg_id: userId }, raw: true })
        const AllRequiredPositionValueParameterList = await dd_positions.findAll({ attributes: ['postn_id', "postn_total_quantity", "postn_ticker", "postn_ticker_id", "postn_user_id", "postn_cash_left"], where: { postn_user_id: userId, postn_position_status: "OPEN", isDeletedPosition: false, postn_trading_mode: tradingMode.trading_mode }, raw: true })

        return AllRequiredPositionValueParameterList
    } catch (error) {
        console.log("error", error)
        return { status: false, error: error }
    }
}
 
const createOrUpdatePosition = async (cashGain, orderUnits, realizedProfit, extraCashGenerated, orderDetails, unsoldStockCashGain, res) => {
    try {
        //find  closed order
        // const closedOrderDetails = await dd_orders.findOne({ where: { order_id: orderId, order_status: "CLOSED", order_trading_mode: tradingMode }, raw: true })
        //check is position exist for ticker
        const checkTickerPositionExist = await dd_positions.findOne({ where: { postn_ticker_id: orderDetails.order_ticker_id, postn_user_id: orderDetails.order_user_id, postn_trading_mode: orderDetails.order_trading_mode, postn_position_status: "OPEN", isDeletedPosition: false } })

        const ladderDetails = await dd_ladders_implementation.findByPk(orderDetails.order_ladder_id);

        if (checkTickerPositionExist == null) {
            //  sum of lad_cash_allocated 
            const totalCashAllocated = convertToCurrency(ladderDetails.lad_cash_allocated || 0); // Use parseFloat to handle numeric
            const totalCashNeeded = convertToCurrency(ladderDetails.lad_cash_needed || 0); // Use parseFloat to handle numeric values
            const totalExtraCashGenerated = extraCashGenerated; // Use parseFloat to handle numeric ;
            const positionAvgPurchasePrice = (cashGain / orderUnits);
            //create position in db

            const recentRun = await dd_recent_run.findOne({ where: { user_id: orderDetails.order_user_id, trading_mode: orderDetails.order_trading_mode } })

            const postionObject = {
                postn_total_quantity: orderUnits,
                postn_ticker: ladderDetails.lad_ticker,
                postn_user_id: orderDetails.order_user_id,
                postn_position_status: 'OPEN',
                postn_exchange: orderDetails.order_exchange,
                postn_trading_mode: orderDetails.order_trading_mode,
                postn_cash_allocated: totalCashAllocated,
                postn_average_purchase_price: positionAvgPurchasePrice,
                postn_automated: 1,
                postn_cash_gain: cashGain,
                postn_realized_profit: realizedProfit,
                postn_ticker_id: orderDetails.order_ticker_id,
                postn_cash_left: 0,
                postn_number_of_ladders: 0,
                postn_cash_needed: totalCashNeeded,
                postn_extra_cash_generated: totalExtraCashGenerated,
                postn_unsold_stock_cash_gain: cashGain,
                recent_run: recentRun?.dataValues?.recent_run_id

            };
            const positionDetails = await dd_positions.create(postionObject)

            await create_user_activity(
                `Position created for ladder ${ladderDetails.lad_id}`,
                postionObject.postn_user_id,
                ladderDetails.lad_id,
                {},
                "Position created",
                1,
                null,
                res
            );

            console.log("positionDetails", positionDetails.dataValues)

            //update position id in realation paramerts
            await updateLadderRelationParameters(orderDetails.order_ladder_id, null, positionDetails.postn_id, res)
            await updateOrdersTradeRelationParameters(orderDetails.order_id, null, null, positionDetails.postn_id, res)
            await updateOrderRelationParameters(orderDetails.order_id, positionDetails.postn_id, res)

            return positionDetails.dataValues
            // await updateTradeRelationParmerters()
        }
        else {
            console.log("else postion")
            console.log("checkTickerPositionExist.postn_total_quantity",checkTickerPositionExist.postn_total_quantity)
            console.log("orderUnits",orderUnits)

            const positionDetails = await dd_positions.findOne({ where: { postn_user_id: orderDetails.order_user_id, postn_position_status: "OPEN", postn_ticker_id: orderDetails.order_ticker_id, postn_trading_mode: orderDetails.order_trading_mode, isDeletedPosition: false }, raw: true });
            //update the position quantity , cash-gain , realized profit , extraCashGenerated
            const newPositionQty = convertToUnits(checkTickerPositionExist.postn_total_quantity) + convertToUnits(orderUnits);
            const newCashGain = convertToCurrency(checkTickerPositionExist.postn_cash_gain) + cashGain;
            const newRealizedProfit = convertToCurrency(checkTickerPositionExist.postn_realized_profit) + realizedProfit;
            const newExtraCashGenerated = convertToCurrency(checkTickerPositionExist.postn_extra_cash_generated) + extraCashGenerated;
            const newUnsoldStocksCashGain = convertToCurrency(checkTickerPositionExist.postn_unsold_stock_cash_gain) + unsoldStockCashGain;

            await dd_positions.update({ postn_total_quantity: newPositionQty, postn_cash_gain: newCashGain, postn_realized_profit: newRealizedProfit, postn_extra_cash_generated: newExtraCashGenerated, postn_unsold_stock_cash_gain: newUnsoldStocksCashGain }, { where: { postn_user_id: orderDetails.order_user_id, postn_position_status: "OPEN", postn_ticker_id: orderDetails.order_ticker_id, postn_trading_mode: orderDetails.order_trading_mode, isDeletedPosition: false } })
            await create_user_activity(
                `Position updated for ladder ${ladderDetails.lad_id}`,
                orderDetails.order_user_id,
                ladderDetails.lad_id,
                {},
                "Update Position",
                1,
                null,
                res
            );
            return positionDetails
        }
    } catch (error) {
        console.log("error", error)
        throw error;
        // return errorResponse(res, 500)
    }
}

const getMarketPriceOnTheBasisOfTradingMode = async (user_id, ticker_id, trading_mode) => {
    try {
        const stockData = await dd_user_stock.findOne({
            attributes: ["us_simulated_price"],
            where: {
                user_id: user_id,
                us_ticker_id: ticker_id,
                isDeleteUserStock: false,
                trading_mode: trading_mode
            },
            raw: true,
        });

        const ltpStockPrice = await dd_stock.findOne({
            where: {
                ticker_id: ticker_id,
            },
            attributes: ["ticker_price"],
            raw: true,
        });

        if (trading_mode === "REALTIME-PAPER" || trading_mode === "REAL") {
            return ltpStockPrice.ticker_price;
        } else if (trading_mode === "SIMULATION-PAPER") {
            return stockData.us_simulated_price;
        }

    } catch (error) {
        throw error;
    }
}

module.exports = { createOrUpdatePosition, getPositionValueRequiredParameterList, getMarketPriceOnTheBasisOfTradingMode }