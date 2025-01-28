const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { dd_user_account_details } = require("../../models/userAcount/userAccountModel");
const { dd_user_configurations } = require("../../util/associations");
const { errorResponse, successResponse } = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");


const toggleTradingMode = async (req, res) => {
    try {
        const requestedData = req.body;
        let tradingMode = requestedData.trading_mode.toUpperCase();
        console.log("tradingMode", tradingMode)
        const userId = convertToUnits(req.params.id);
        //update trade-mode
        const configurationStatus = await dd_user_configurations.update(
            { trading_mode: tradingMode },
            { where: { reg_id: userId }, raw: true }
        );
        //update account trading mode this below is removed after dis

        const updateTradingModeOfAccount = await dd_user_account_details.findOne(
            { where: { account_user_id: userId, account_trading_mode: tradingMode ,isAccountDetailsDeleted:false }, raw: true }
        );

        const recent_run = await dd_recent_run.findOne({
            where: { user_id:  userId, trading_mode:tradingMode },
            raw: true,
          });

        if (updateTradingModeOfAccount == null) {

            const uadc = await dd_user_account_details.create({
                account_user_id: userId,
                account_funds_in_play: 1000000,
                account_cash_left: 1000000,
                account_cash_deposit: 1000000,
                account_unallocated_cash: 1000000,
                account_cash_for_new_ladders: 1000000,
                account_trading_mode: tradingMode,
                recent_run: recent_run?.recent_run_id
            }, { where: { account_user_id: userId, }, raw: true }
            );

            // console.log("uadc", uadc)
        }

        console.log("configurationStatus", configurationStatus)
        console.log("updateTradingModeOfAccount", updateTradingModeOfAccount)
        return successResponse(res, 200, "Operation Completed", {
            trading_mode: tradingMode,
        })
    } catch (error) {
        console.log(error);
        return errorResponse(res, 500, "Server Error", error)
    }
}

module.exports = { toggleTradingMode }
