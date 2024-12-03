const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { Sequelize } = require("sequelize");
const {
  errorResponse,
  successResponse,
} = require("../errorhandler/responseHandler");
const { findTickerPriceByLadIdFromDB } = require("../reuse/reusableMethods");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const { dd_selected_stocks } = require("../../util/associations");
const { create_user_activity } = require("../activity/activityMethods");
const {
  executePartialBuyOrder,
  executePartialSellOrder,
} = require("../order/fomoOrderMethods");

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
      res
    );

    await successResponse(
      res,
      200,
      "Sucessfully placed a buy order to add cash"
    );
  } catch (error) {
    await errorResponse(res, 500, error.message, error);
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

    console.log("currentPrice____", currentPrice);

    console.log(
      "all your values from the",
      new_cash_withdraw,
      currentPrice,
      stocks_to_be_sold,
      new_initial_buy_quantity,
      new_order_size,
      new_step_size,
      new_cash_needed,
      lad_id,
      lad_user_id,
      time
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
      res
    );

    successResponse(res, 200, "Successfully withdrawn your cash from a ladder");
  } catch (err) {
    errorResponse(res, 400, "error while withdrawing cash from a ladder", err);
  }
};

module.exports = {
  addFomoCash,
  withdrawFomoCash,
};
