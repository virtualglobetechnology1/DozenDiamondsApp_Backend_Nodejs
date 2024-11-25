const { dd_user_account_details } = require("../../models/userAcount/userAccountModel")
const { successResponse, errorResponse } = require("../errorhandler/responseHandler")
const { convertToUnits } = require("../reuse/conversion")
const { getLtpStockListByTokenSymbols } = require("../smartAPIs/smartApiFunctions")
const { getPositionValueRequiredParameterList } = require("../position/positionMethods")
const { getUnrealizedProfitRequiredParameterList } = require("../trade/tradeMethods")
const { getSimulatedCurrentPriceWithTickerAndTickerId } = require("../reuse/reusableMethods")


const getAccountDetailsApi = async (req, res) => {

    try {

        successResponse(res,)
    }
    catch (error) {
        errorResponse(res, 500,)
    }
}

const addFundToUserAccount = async (req, res) => {
    // const request_time = moment().format("HH:mm:ss");
    try {
        let data = req.body;
        const userId = parseInt(req.params.id);
        if (!req.params.id) {
            return res.status(400).send({
                status: false,
                message: "User id is required field in params",
                error: {
                    description: "Missing user ID in request parameters",
                    suggestion: "Please provide the user ID in the request parameters.",
                },
            });
        }


        const findAccountCashDepositeAndCashLeftAndFundsInPlay = await dd_user_account_details.findOne({
            attributes: ["account_cash_deposit", "account_cash_left", "account_funds_in_play"],
            where: { account_user_id: userId },
            raw: true,
        });

        if (!findAccountCashDepositeAndCashLeftAndFundsInPlay) {
            return res.status(404).send({
                status: false,
                message: "Error, user account not found.",
                error: {
                    description: "User account not found",
                    suggestion: "Please ensure you have provided the correct user ID.",
                },
            });
        }
        const updateAccountCashDeposite = (
            convertToCurrency(userAccDetails.account_cash_deposit) + convertToCurrency(data.amount)
        ).toFixed(2);
        const updateAccountCashleft = (
            convertToCurrency(userAccDetails.account_cash_left) + convertToCurrency(data.amount)
        ).toFixed(2);
        const updateAccountFundsInPlay = (
            convertToCurrency(userAccDetails.account_funds_in_play) + convertToCurrency(data.amount)
        ).toFixed(2);
        await dd_user_account_details.update(
            { account_cash_deposit: updateAccountCashDeposite, account_cash_left: updateAccountCashleft, account_funds_in_play: updateAccountFundsInPlay },
            { where: { user_id: userId }, raw: true }
        );
        return successResponse(res, 200, "Fund Added Successfully", {
            description: "The fund was added successfully.",
            suggestion: "Proceed with the next step.",
        })
    } catch (error) {
        errorResponse(res, 500)
    }
}
const getUserAccountCashDetails = async (req, res) => {
    try {
        const userId = parseInt(req.params.id);
        const tradingMode = req.current_trading_mode;
        const accountDetails = await dd_user_account_details.findOne({ attributes: ["account_unallocated_cash", "account_cash_left_in_ladders", "account_cash_needed_for_active_ladders", "account_extra_cash_left", "account_extra_cash_generated", "account_cash_for_new_ladders", "account_funds_in_play", "account_cash_left"], where: { account_user_id: userId, account_trading_mode: tradingMode }, raw: true })

        return successResponse(res, 200, "Success", accountDetails)
    } catch (error) {
        console.log("error", error)
        errorResponse(res, 500)
    }
}
const getUserAccountDetails = async (req, res) => {
    try {
        const userId = parseInt(req.params.id);
        const tradingMode = req.current_trading_mode;
        console.log("tradingMode", tradingMode)
        console.log("userId", userId)
        let accountDetails = await dd_user_account_details.findOne({ attributes: { exclude: ["createdAt", "updatedAt"] }, where: { account_user_id: userId, account_trading_mode: tradingMode }, raw: true })
        console.log("accountDetails", accountDetails)
        accountDetails.position_value_required_parameters = await getPositionValueRequiredParameterList(userId)
        accountDetails.unrealized_profit_required_parameters = await getUnrealizedProfitRequiredParameterList(userId)
        //find CurrentPrice According to trading mode
        let currenPriceParameterList = []
        if (true) {
            let tickerList = accountDetails.position_value_required_parameters.map((ele) => {
                return ele.postn_ticker_id
            })
            currenPriceParameterList = await getSimulatedCurrentPriceWithTickerAndTickerId(tickerList, userId)
        }
        else {
            currenPriceParameterList = await getLtpStockListByTokenSymbols()
        }
        accountDetails.currentPrices = currenPriceParameterList
        return successResponse(res, 200, "Success", accountDetails)
    } catch (error) {
        console.log("error", error)
        errorResponse(res, 500)
    }
}

module.exports = { getAccountDetailsApi, addFundToUserAccount, getUserAccountDetails, getUserAccountCashDetails }