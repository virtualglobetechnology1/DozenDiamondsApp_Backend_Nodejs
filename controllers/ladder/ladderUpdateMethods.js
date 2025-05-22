
const { errorResponse, successResponse, InternalServerError } = require("../errorhandler/responseHandler")
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels")

const moment = require('moment');
const { convertToCurrency, convertToUnits } = require("../reuse/conversion")
const { calculateLadderNumberOfStepsBelow } = require("../calculations/calculations")
const { dd_orders } = require("../../models/order/orderModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_stock } = require("../../models/stock/stockModel");
const updateLadderStatusParameters = async (ladderId, ladderCashGain, ladderLastTradePrice, ladderCurrentQty, ladderInitialBuyExecuted, ladderLastTradeOrderPrice, ladderCashNeeded, res) => {
    try {
        // console.log(ladderId, ladderCashGain, ladderLastTradePrice, ladderCurrentQty, ladderInitialBuyExecuted, ladderLastTradeOrderPrice)
        const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, { raw: true })
        const updateData = {};

        if (ladderCashGain !== null && ladderCashGain !== undefined) {
            const newLadderCashGain = convertToCurrency(ladderDetails.lad_cash_gain) + convertToCurrency(ladderCashGain)
            updateData.lad_cash_gain = newLadderCashGain;
        }
        if (ladderLastTradePrice !== null && ladderLastTradePrice !== undefined) {
            const numberOfStepsBelow = await calculateLadderNumberOfStepsBelow(convertToCurrency(ladderLastTradePrice), convertToCurrency(ladderDetails.lad_step_size))
            updateData.lad_num_of_steps_below = numberOfStepsBelow;
            updateData.lad_last_trade_price = ladderLastTradePrice;
        }
        if (ladderCurrentQty !== null && ladderCurrentQty !== undefined) {
            const newLadderCurrentQty = convertToUnits(ladderDetails.lad_current_quantity) + convertToUnits(ladderCurrentQty)
            updateData.lad_current_quantity = newLadderCurrentQty;
        }
        if (ladderInitialBuyExecuted !== null && ladderInitialBuyExecuted !== undefined) {
            updateData.lad_initial_buy_executed = ladderInitialBuyExecuted;
        }
        if (ladderLastTradeOrderPrice !== null && ladderLastTradeOrderPrice !== undefined) {
            updateData.lad_last_trade_order_price = ladderLastTradeOrderPrice;
        }
        if (ladderCashNeeded !== null && ladderCashNeeded !== undefined) {
            updateData.lad_cash_needed = ladderCashNeeded;
        }
        console.log("ladderId", ladderId);

        const total_tax_cost = await dd_orders.sum('total_tax_cost', {
            where: {
                order_ladder_id: ladderId,
                order_status: "CLOSED",
                isDeletedOrders: false,
            }
        });

        const actual_brokerage_cost = await dd_orders.sum('actual_brokerage_cost', {
            where: {
                order_ladder_id: ladderId,
                order_status: "CLOSED",
                isDeletedOrders: false,
            }
        });

        updateData.total_tax_cost = (convertToCurrency(total_tax_cost)).toFixed(2);
        updateData.actual_brokerage_cost = (convertToCurrency(actual_brokerage_cost)).toFixed(2);

        console.log("ladder details", updateData);

        const isLadderStatusParameters = await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderId } })

    } catch (error) {
        console.log("error", error)
        return errorResponse(
            res,
            new InternalServerError(
                error.message,
                500,
                "An unexpected error occurred while updating ladder status parameters."
            ),
            req.url
        );
    }
}
const updateLadderRelationParameters = async (ladderId, tradeId, positionId, res) => {
    try {
        // console.log(ladderId, tradeId)
        const updateData = {};

        if (tradeId !== null && tradeId !== undefined) {
            updateData.lad_recent_trade_id = tradeId;
        }
        if (positionId !== null && positionId !== undefined) {
            updateData.lad_position_id = positionId;
        }
        const isLadderDefinitionParameterUpdated = await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderId } })
        // console.log("isLadderDefinitionParameterUpdated", isLadderDefinitionParameterUpdated)
    } catch (error) {

        return errorResponse(
            res,
            new InternalServerError(
                error.message,
                500,
                "An unexpected error occurred while updating ladder relation parameters."
            ),
            req.url
        );
    }
}
const updateLadderPerformanceParameters = async (ladderId, extraCashGenerated, realizedProfit, res) => {
    try {
        ladderDetails = await dd_ladders_implementation.findByPk(ladderId);
        if (ladderDetails != null) {
            const updateData = {};

            if (extraCashGenerated !== null && extraCashGenerated !== undefined) {
                updateData.lad_extra_cash_generated = convertToCurrency(ladderDetails.lad_extra_cash_generated) + extraCashGenerated;
            }
            if (realizedProfit !== null && realizedProfit !== undefined) {
                updateData.lad_realized_profit = convertToCurrency(ladderDetails.lad_realized_profit) + realizedProfit;
            }
            const isladderPerfomanceParametersUpdated = await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderId } })
            // console.log("isladderPerfomanceParametersUpdated", isladderPerfomanceParametersUpdated)
        } else {
            // Ladder not found
        }
    } catch (error) {

        return errorResponse(
            res,
            new InternalServerError(
                error.message,
                500,
                "An unexpected error occurred while updating Ladder Performance Parameters."
            ),
            req.url
        );
    }
}
const updateLadderCalculatedParameters = async (ladderId, unsoldStockCashGain, res) => {
    try {
        ladderDetails = await dd_ladders_implementation.findByPk(ladderId);
        if (ladderDetails != null) {
            const updateData = {};

            if (unsoldStockCashGain !== null && unsoldStockCashGain !== undefined) {
                updateData.lad_unsold_stock_cash_gain = convertToCurrency(ladderDetails.lad_unsold_stock_cash_gain) + unsoldStockCashGain;
            }

            const isladderCalculatedParametersUpdated = await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderId } })
            // console.log("isladderPerfomanceParametersUpdated", isladderPerfomanceParametersUpdated)
        } else {
            // Ladder not found
        }
    } catch (error) {

        return errorResponse(
            res,
            new InternalServerError(
                error.message,
                500,
                "An unexpected error occurred while updating Ladder Calculated Parameters."
            ),
            req.url
        );
    }
}

const calculateUpdatedEstimatedCashPerMonth = (estimated_extra_cash_per_month, lad_cash_generated_cash, createdAt) => {
    if (!createdAt) {
        throw new Error("createdAt is required");
    }

    const baseCash = parseFloat(estimated_extra_cash_per_month) || 0;
    const generatedCash = parseFloat(lad_cash_generated_cash) || 0;

    const startDate = moment(createdAt);
    const endDate = moment();
    

    const monthsDiff = endDate.diff(startDate, 'months', true);
    const effectiveMonths = monthsDiff > 0 ? monthsDiff : 1;

    const additionalMonthly = generatedCash / effectiveMonths;

    const updatedEstimated = baseCash + additionalMonthly;
    return parseFloat(updatedEstimated.toFixed(2));
};

const updateLadderTimeToRecoverInMonth = async (lad_id) => {
    try {
        const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, { raw: true })
        if (!ladderDetails) {
            throw new Error("Ladder details not found");
        }


        
        console.log("estimated_extra_cash_per_month1234", estimated_extra_cash_per_month)
        const estimatedTimeToRecover = (convertToCurrency(ladderDetails?.lad_cash_allocated) - convertToCurrency(ladderDetails?.lad_extra_cash_generated)) / estimated_extra_cash_per_month;
        
        
        let currentStockPrice ;
        if(ladderDetails?.lad_trading_mode == "SIMULATION-PAPER"){
            const userStock = await dd_user_stock.findOne({
                where: { us_ticker_id: ladderDetails?.lad_ticker_id, user_id: ladderDetails?.lad_user_id },
                attributes: ['us_simulated_price'],
                raw: true
            });
            currentStockPrice = convertToCurrency(userStock?.us_simulated_price);
        }else{
            const userStock = await dd_stock.findOne({
                where: { ticker_id: ladderDetails?.lad_ticker_id },
                attributes: ['ticker_price'],
                raw: true
            });
            currentStockPrice = convertToCurrency(userStock?.ticker_price);
        }
        
        const estimated_extra_cash_per_month = calculateUpdatedEstimatedCashPerMonth(ladderDetails?.lad_estimated_extra_cash_per_month || 13000, ladderDetails?.lad_cash_generated_cash, ladderDetails?.createdAt);
        const estimatedTimeToRecoverInYear = parseFloat((estimatedTimeToRecover / 12).toFixed(2));

         const lad_cash_allocated = convertToCurrency(ladderDetails?.lad_cash_allocated);
         const lad_current_qty = Number(ladderDetails?.lad_current_qty || 0);
           const lad_cash_needed = convertToCurrency(ladderDetails?.lad_cash_needed || 0);
           const lad_extra_cash_generated = convertToCurrency(ladderDetails?.lad_extra_cash_generated || 0);

             const market_value = lad_current_qty * currentStockPrice;
               const effectiveLossAmount = lad_cash_allocated - (market_value + lad_cash_needed + lad_extra_cash_generated);

               const time_to_recover_losses_in_days = estimated_extra_cash_per_month > 0
            ? parseFloat(((effectiveLossAmount / estimated_extra_cash_per_month) * 30).toFixed(2))
            : null;

        const updateData = { time_to_recover_investment_in_years: estimatedTimeToRecoverInYear,
             estimated_extra_cash_per_month: estimated_extra_cash_per_month ,
             time_to_recover_losses_in_days: time_to_recover_losses_in_days,
             };

        const isLadderTimeToRecoverUpdated = await dd_ladders_implementation.update(updateData, { where: { lad_id: lad_id } })
        console.log("isLadderTimeToRecoverUpdated", updateData)

    } catch (error) {
        console.log("error", error)
        throw error;

    }
}
module.exports = { updateLadderTimeToRecoverInMonth, updateLadderStatusParameters, updateLadderRelationParameters, updateLadderPerformanceParameters, updateLadderCalculatedParameters }