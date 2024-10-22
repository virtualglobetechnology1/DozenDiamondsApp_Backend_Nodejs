const { dd_user_activity, dd_user_activity_auxiliary } = require("../../models/Activity/activityModel")
const { dd_ladders_definition, dd_ladders_definition_auxiliary } = require("../../models/ladder/ladderDefinitationModel")
const { dd_ladders_implementation, dd_ladders_implementation_auxiliary } = require("../../models/ladder/ladderModels")
const { dd_orders, dd_orders_auxiliary } = require("../../models/order/orderModel")
const { dd_orders_trades, dd_orders_trades_auxiliary } = require("../../models/ordersTrades/ordersTradesModel")
const { dd_positions, dd_positions_auxiliary } = require("../../models/position/positionModels")
const { dd_selected_stocks_auxiliary } = require("../../models/stock/selectedStocksModel")
const { dd_trades, dd_trades_auxiliary } = require("../../models/trade/tradeModels")
const { dd_registrations_auxiliary } = require("../../models/user/registrationModel")
const { dd_user_account_details, dd_user_account_details_auxiliary } = require("../../models/userAcount/userAccountModel")
const { dd_registrations, dd_selected_stocks } = require("../../util/associations")
const { sequelizeInstance } = require("../../util/database")
const { errorResponse, successResponse } = require("../errorhandler/responseHandler")
const { convertToUnits } = require("../reuse/conversion")


const changeCountry = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const country = req.body.country
        const isCountryUpdated = await dd_registrations.update({ reg_country: country }, { where: { reg_id: userId } })

        return successResponse(res, 200, "Success", isCountryUpdated)
    } catch (error) {
        console.log("error", error)
        return errorResponse(res, error)
    }
}
const fetchCurrentSelectedCountry = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode

        const userDetails = await dd_registrations.findOne({ attributes: ["reg_country"], where: { reg_id: userId, reg_status: "ACTIVE" } })

        return successResponse(res, 200, "Success", userDetails)
    } catch (error) {
        console.log("error", error)
        return errorResponse(res, error)
    }
}


module.exports = { fetchCurrentSelectedCountry, changeCountry }