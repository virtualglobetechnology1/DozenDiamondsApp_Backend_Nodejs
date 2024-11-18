const { dd_user_configurations } = require("../../util/associations");
const { errorResponse, successResponse } = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");


const toggleTradingMode = async (req, res) => {
    try {
        const requestedData = req.body;
        let tradingMode = requestedData.trading_mode;
        const userId = convertToUnits(req.params.id);
        //update trade-mode
        const configurationStatus = await dd_user_configurations.update(
            { trading_mode: tradingMode },
            { where: { reg_id: userId }, raw: true }
        );

        console.log("configurationStatus", configurationStatus)
        return successResponse(res, 200, "Operation Completed", {
            trading_mode: tradingMode,
        })
    } catch (error) {
        console.log(error);
        return errorResponse(res, 500, "Server Error", error)
    }
}

module.exports = { toggleTradingMode }
