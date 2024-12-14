const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const { errorResponse } = require("../errorhandler/responseHandler");
const { convertToUnits, convertToCurrency } = require("./conversion");

const fetchDefaultBuySellQtyOfLadder = async (ladId) => {
    try {
        const ladderDetails = await dd_ladders_implementation.findByPk(ladId, {
            attributes: ["lad_default_buy_sell_quantity"],
            raw: true,
        });
        return convertToUnits(ladderDetails.lad_default_buy_sell_quantity);
    } catch (error) {
        console.log(error);
        return { status: false, error: error };
    }
};
const fetchLadderStepSize = async (ladId) => {
    try {
        const ladderDetails = await dd_ladders_implementation.findByPk(ladId, {
            attributes: ["lad_step_size"],
            raw: true,
        });
        return convertToCurrency(ladderDetails.lad_step_size);
    } catch (error) {
        console.log(error);
        return { status: false, error: error };
    }
};



// const getSimulatedCurrentPriceWithTickerAndTickerId = async (
//     tickerIdList,
//     userId
// ) => {
//     try {
//         const AllRequiredSimulatedValueParameterList =
//             await dd_selected_stocks.findAll({
//                 attributes: [
//                     "ss_ticker_id",
//                     "ss_reg_id",
//                     "ss_ticker",
//                     "ss_simulated_price",
//                     "ss_ltp_provided_by_broker"
//                 ],
//                 where: { ss_ticker_id: tickerIdList, ss_reg_id: userId },
//                 raw: true,
//             });
//         // console.log("AllRequiredSimulatedValueParameterList", AllRequiredSimulatedValueParameterList)

//         return AllRequiredSimulatedValueParameterList;
//     } catch (error) {
//         console.log("error", error);
//     }
// };
module.exports = { fetchDefaultBuySellQtyOfLadder, fetchLadderStepSize }