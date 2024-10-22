const {
  errorResponse,
} = require("../controllers/errorhandler/responseHandler");
const { convertToUnits } = require("../controllers/reuse/conversion");
const { dd_user_configurations } = require("../util/associations");

const checkCurrentTradingMode = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.params.id);
    const currentTradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: { reg_id: userId },
      raw: true,
    });

    req.current_trading_mode = currentTradingMode.trading_mode;
    next();
  } catch (error) {
    errorResponse(res, 500);
  }
};

module.exports = { checkCurrentTradingMode };
