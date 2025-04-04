const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const { errorResponse, InternalServerError } = require("../errorhandler/responseHandler");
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
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching default buy sell quantity of ladder."
      ),
      req.url
    );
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
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching ladder step size."
      ),
      req.url
    );
  }
};

module.exports = { fetchDefaultBuySellQtyOfLadder, fetchLadderStepSize };
