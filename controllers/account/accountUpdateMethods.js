const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_user_account_details } = require("../../models/userAcount/userAccountModel");
const { errorResponse, InternalServerError } = require("../errorhandler/responseHandler");
const {
    convertToCurrency,
    convertToUnits,
} = require("../reuse/conversion");

const updateAccountPerformanceParameters = async (orderDetails, realizedProfit, extraCashGenerated) => {
    try {
        const accountDetails = await dd_user_account_details.findOne({ where: { account_user_id: orderDetails.order_user_id, account_trading_mode: orderDetails.order_trading_mode, isAccountDetailsDeleted: false }, raw: true });
        if (accountDetails != null) {
            const updateData = {};

            if (realizedProfit !== null && realizedProfit !== undefined) {
                updateData.account_realized_profit = convertToCurrency(accountDetails.account_realized_profit) + realizedProfit;
            }
            if (extraCashGenerated !== null && extraCashGenerated !== undefined) {
                updateData.account_extra_cash_generated = convertToCurrency(accountDetails.account_extra_cash_generated) + extraCashGenerated;
            }
            if (extraCashGenerated !== null && extraCashGenerated !== undefined) {
                updateData.account_extra_cash_left = convertToCurrency(accountDetails.account_extra_cash_left) + extraCashGenerated;
            }
            if (extraCashGenerated !== null && extraCashGenerated !== undefined) {
                updateData.account_cash_for_new_ladders = convertToCurrency(accountDetails.account_cash_for_new_ladders) + extraCashGenerated;
            }

            const isAccountPerformanceParametersUpdated = await dd_user_account_details.update(updateData, { where: { account_user_id: orderDetails.order_user_id, account_trading_mode: orderDetails.order_trading_mode, isAccountDetailsDeleted: false }, raw: true })
            console.log("isAccountPerformanceParametersUpdated", isAccountPerformanceParametersUpdated, updateData)
        } else {
            // Account details not found
            console.log("Account details not found");
        }
    } catch (error) {
        console.log(error);
        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while updating Account Performance Parameters."
            ),
            req.url
          );
    }

}
const updateAccountCalculatedValuesParameters = async (orderDetails, unsoldStockCashGain, differenceInPrevAndCurrentcashNeededOfALadder) => {
    try {
        const accountDetails = await dd_user_account_details.findOne({ where: { account_user_id: orderDetails.order_user_id, account_trading_mode: orderDetails.order_trading_mode, isAccountDetailsDeleted: false }, raw: true });
        if (accountDetails != null) {
            const updateData = {};

            if (unsoldStockCashGain !== null && unsoldStockCashGain !== undefined) {
                updateData.account_unsold_stocks_cash_gain = convertToCurrency(accountDetails.account_unsold_stocks_cash_gain) + unsoldStockCashGain;
            }
            if (differenceInPrevAndCurrentcashNeededOfALadder !== null && differenceInPrevAndCurrentcashNeededOfALadder !== undefined) {
                updateData.account_cash_needed_for_active_ladders = convertToCurrency(accountDetails.account_cash_needed_for_active_ladders) + differenceInPrevAndCurrentcashNeededOfALadder;
            }
            if (differenceInPrevAndCurrentcashNeededOfALadder !== null && differenceInPrevAndCurrentcashNeededOfALadder !== undefined) {
                updateData.account_cash_needed_for_active_ladders = convertToCurrency(accountDetails.account_cash_needed_for_active_ladders) + differenceInPrevAndCurrentcashNeededOfALadder;
            }

            const isAccountCalculatedParametersUpdated = await dd_user_account_details.update(updateData, { where: { account_user_id: orderDetails.order_user_id, account_trading_mode: orderDetails.order_trading_mode, isAccountDetailsDeleted: false }, raw: true })
            console.log("isAccountCalculatedParametersUpdated", isAccountCalculatedParametersUpdated, updateData, convertToCurrency(accountDetails.account_unsold_stocks_cash_gain), unsoldStockCashGain, accountDetails)
        } else {
            // Account details not found
            console.log("Account details not found");
        }
    } catch (error) {
        console.log(error);
        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while updating Account Calcuated Values Parameter."
            ),
            req.url
          );
    }
}
const updateAccountStatusParameters = async (userId, tradingMode) => {
    try {
        const accountDetails = await dd_user_account_details.findOne({ where: { account_user_id: orderDetails.order_user_id, account_trading_mode: orderDetails.order_trading_mode, isAccountDetailsDeleted: false }, raw: true });
        if (accountDetails != null) {
            const updateData = {};

            if (unsoldStockCashGain !== null && unsoldStockCashGain !== undefined) {
                updateData.account_unsold_stock_cash_gain = convertToCurrency(accountDetails.account_unsold_stock_cash_gain) + unsoldStockCashGain;
            }

            const isAccountStatusParametersUpdated = await dd_user_account_details.update(updateData, { where: { account_user_id: orderDetails.order_user_id, account_trading_mode: orderDetails.order_trading_mode, isAccountDetailsDeleted: false }, raw: true })
            console.log("isAccountStatusParametersUpdated", isAccountStatusParametersUpdated, updateData)
        } else {
            // Account details not found
            console.log("Account details not found");
        }
    } catch (error) {
        return { err: error, status: false }
    }

}

const addLadderCashNeededInAccountUnallocatedCash = async (ladderCashNeeded, userId, tradingMode, res) => {
    try {

        console.log("ladderCashNeeded", ladderCashNeeded)
        const userAccountDetails = await dd_user_account_details.findOne({ attributes: ["account_unallocated_cash"], where: { account_user_id: userId, isAccountDetailsDeleted: false, account_trading_mode: tradingMode }, raw: true })
        const newLadderCashNeeded = convertToCurrency(userAccountDetails.account_unallocated_cash) + convertToCurrency(ladderCashNeeded)
        console.log("newLadderCashNeeded", newLadderCashNeeded)
        //update 
        const isAccountUnallocatedCashUpdated = await dd_user_account_details.update({ account_unallocated_cash: newLadderCashNeeded }, { where: { account_user_id: userId, isAccountDetailsDeleted: false, account_trading_mode: tradingMode } })
        console.log("isAccountUnallocatedCashUpdated", isAccountUnallocatedCashUpdated)
    } catch (error) {
        console.log("error", error)
        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while saving Ladder Definition."
            ),
            req.url
          );
    }
}
module.exports = { updateAccountPerformanceParameters, updateAccountCalculatedValuesParameters, updateAccountStatusParameters, addLadderCashNeededInAccountUnallocatedCash }