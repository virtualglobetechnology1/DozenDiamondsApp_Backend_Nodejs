const { dd_positions } = require("../../models/position/positionModels");
const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");
const { getCurrentPrice } = require("../reuse/reusableMethods");

const fetchAllOpenPositions = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;

    const positionDetails = await dd_positions.findAll({
      where: {
        postn_user_id: userId,
        postn_position_status: "OPEN",
        postn_trading_mode: tradingMode,
      },
      raw: true,
    });

    for (let position of positionDetails) {
      //find current price and store in order object
      position.current_price = await getCurrentPrice(
        position.postn_ticker_id,
        userId,
        tradingMode
      );
    }

    return successResponse(res, 200, "Success", positionDetails);
  } catch (error) {
    console.log(error);
    return errorResponse(res, 500);
  }
};

module.exports = { fetchAllOpenPositions };
