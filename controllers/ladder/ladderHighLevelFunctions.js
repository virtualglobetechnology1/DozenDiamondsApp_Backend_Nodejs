const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { Sequelize } = require("sequelize");
const {
  errorResponse,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { findTickerPriceByLadIdFromDB } = require("../reuse/reusableMethods");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const { create_user_activity } = require("../activity/activityMethods");
const {
  executePartialBuyOrder,
  executePartialSellOrder,
} = require("../order/fomoOrderMethods");
const { sequelizeInstance } = require("../../util/database");
const { checkAngelOneCashDetails } = require("../brokerApis/angelOneApis/angelOneMethods");
const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketController");

const addFomoCash = async function (req, res) {
  try {
    const lad_user_id = req.params.id;
    const {
      new_cash_added,
      stocks_to_be_bought,
      new_initial_buy_quantity,
      new_order_size,
      new_step_size,
      new_cash_needed,
      lad_id,
      time,
    } = req.body;

    await checkAngelOneCashDetails(lad_user_id,new_cash_added)

    const currentPrice = await findTickerPriceByLadIdFromDB(
      lad_user_id,
      lad_id
    );

    await executePartialBuyOrder(
      new_cash_added,
      lad_id,
      lad_user_id,
      currentPrice,
      new_initial_buy_quantity,
      stocks_to_be_bought,
      new_cash_needed,
      new_step_size,
      new_order_size,
      time * 60,
      createRealTradingOrder,
      res,
    );

    await successResponse(
      res,
      200,
      "Sucessfully placed a buy order to add cash"
    );
  } catch (error) {
    const userId = req.params.id;
    await create_user_activity(
      "Error from addFomoCash function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating ladder status parameters."
      ),
      req.url
    );
  }
};

const withdrawFomoCash = async function (req, res) {
  try {
    const lad_user_id = req.params.id;
    const {
      new_cash_withdraw,
      stocks_to_be_sold,
      new_initial_buy_quantity,
      new_order_size,
      new_step_size,
      new_cash_needed,
      lad_id,
      time,
    } = req.body;

    const currentPrice = await findTickerPriceByLadIdFromDB(
      lad_user_id,
      lad_id
    );

    await executePartialSellOrder(
      new_cash_withdraw,
      currentPrice,
      stocks_to_be_sold,
      new_initial_buy_quantity,
      new_order_size,
      new_step_size,
      new_cash_needed,
      lad_id,
      lad_user_id,
      time * 60,
      createRealTradingOrder,
      res,
    );

    successResponse(res, 200, "Successfully withdrawn your cash from a ladder");
  } catch (error) {
    const userId = req.params.id;
    await create_user_activity(
      "Error from withdrawFomoCash function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating withdraw FOMO cash."
      ),
      req.url
    );
  }
};

module.exports = {
  addFomoCash,
  withdrawFomoCash,
};
