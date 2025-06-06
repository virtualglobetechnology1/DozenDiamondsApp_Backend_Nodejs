const {
  errorResponse,
  InternalServerError,
} = require("../controllers/errorhandler/responseHandler");
const { convertToUnits } = require("../controllers/reuse/conversion");
const { dd_broker } = require("../models/broker/brokerModel");
const { dd_user_configurations } = require("../util/associations");

const checkCurrentTradingMode = async (req, res, next) => {
  try {
    console.log("here is the check current trading mode first");
    const allowedTradingModeForDashboard = {
      REAL: 1,
      "REALTIME-PAPER": 1,
      "SIMULATION-PAPER": 1,
    };
    const userId = convertToUnits(req.userId ?? req.params.id);
    const currentTradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: { reg_id: userId },
      raw: true,
    });
    if (!currentTradingMode) {
      throw Error("UserId not found");
    }
    req.current_trading_mode = allowedTradingModeForDashboard[
      req.query?.trading_mode
    ]
      ? req.query?.trading_mode
      : currentTradingMode.trading_mode;
    const baseUrl = `${req.protocol}://${req.hostname}`;
    // console.log(`Base URL: ${baseUrl}`);

    req.base_url = baseUrl;
    console.log("here is the check current trading mode");
    next();
  } catch (error) {
    console.log("here is the error: ", error);
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};
const checkCurrentSelectedBroker = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.params.id);
    const currentSelectedBroker = await dd_user_configurations.findOne({
      attributes: ["broker_id"],
      where: { reg_id: userId },
      raw: true,
    });

    const brokerDetails = await dd_broker.findByPk(
      currentSelectedBroker.broker_id,
      { raw: true }
    );

    req.current_selected_broker = brokerDetails.broker_name;
    req.current_selected_broker_id = currentSelectedBroker.broker_id;
    next();
  } catch (error) {
    errorResponse(res, 500);
  }
};

module.exports = { checkCurrentTradingMode, checkCurrentSelectedBroker };
