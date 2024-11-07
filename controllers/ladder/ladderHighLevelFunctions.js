const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { Sequelize } = require("sequelize");
const {
  errorResponse,
  successResponse,
} = require("../errorhandler/responseHandler");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const { dd_selected_stocks } = require("../../util/associations");
const { create_user_activity } = require("../activity/activityMethods");

const withdrawOrAddFundsToLadder = async (req, res) => {
  try {
    const lad_user_id = req.params.id;
    const { lad_id, stocks_to_be_bought } = req.body;

    if (!lad_id || !lad_user_id) {
      return res
        .status(400)
        .json({ message: "lad_id and lad_user_id are required." });
    }

    console.log(
      "Finding ladder with lad_id:",
      lad_id,
      "and lad_user_id:",
      lad_user_id
    );

    const ladder = await dd_ladders_implementation.findOne({
      where: { lad_id: lad_id, lad_user_id: lad_user_id },
    });

    // if (!ladder) {
    //     return res.status(404).json({ message: "Ladder not found for the specified user." });
    // }

    // ladder.cash_needed = new_cash_needed;
    // ladder.order_size = new_order_size;
    // ladder.step_size = new_step_size;

    // await ladder.save({ transaction });
    const selectedTickerDetails = await dd_selected_stocks.findOne({
      where: { ss_ticker_id: ladder.lad_ticker_id, ss_reg_id: lad_user_id },
      raw: true,
    });

    const currentPrice = convertToCurrency(
      selectedTickerDetails.ss_simulated_price
    );

    // if (!ladder.lad_position_id) {
    //     return res.status(400).json({ message: "Ladder position ID cannot be null." });
    // }
    if (stocks_to_be_bought > 0) {
      const buyOrderData = {
        order_type: "BUY",
        order_status: "OPEN",
        order_user_id: lad_user_id,
        order_position_id: ladder.lad_position_id,
        order_automated: true,
        order_open_price: currentPrice,
        order_trading_mode: ladder.lad_trading_mode,
        order_units: stocks_to_be_bought,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: ladder.lad_exchange,
        order_ticker_id: ladder.lad_ticker_id,
        order_stock_name: ladder.lad_ticker,
        order_follow_up: "FOLLOW_ADD_CASH",
      };
      await dd_orders.create(buyOrderData);
      // if buy order created then activity title as buy order created for adding cash from ladder.

      let type = `Add cash Buy Order`;
      let jsonData = {};
      jsonData.buy_entry = convertToCurrency(currentPrice);
      jsonData.buyQuantity = convertToUnits(stocks_to_be_bought);

      await create_user_activity(
        `${buyOrderData.order_stock_name} Buy order created for adding cash from ladder.`,
        lad_user_id,
        lad_id,
        jsonData,
        type,
        res
      );
    } else if (stocks_to_be_bought < 0) {
      const sellOrderData = {
        order_type: "SELL",
        order_status: "OPEN",
        order_user_id: lad_user_id,
        order_position_id: ladder.lad_position_id,
        order_automated: true,
        order_open_price: currentPrice,
        order_trading_mode: ladder.lad_trading_mode,
        order_units: stocks_to_be_bought,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: ladder.lad_exchange,
        order_ticker_id: ladder.lad_ticker_id,
        order_stock_name: ladder.lad_ticker,
        order_follow_up: "FOLLOW_WITHDRAW_CASH",
      };
      await dd_orders.create(sellOrderData);

      // if sell order created then activity title as
      let type = `Withdraw cash Sell Order`;
      let jsonData = {};
      jsonData.sell_entry = convertToCurrency(currentPrice);
      jsonData.sellQuantity = -convertToUnits(stocks_to_be_bought);

      await create_user_activity(
        `${sellOrderData.order_stock_name} sell order created for withdrawing cash from ladder.`,
        lad_user_id,
        lad_id,
        jsonData,
        type,
        res
      );
    }

    return successResponse(
      res,
      200,
      "Ladder Cash Withdrawn or added successfully."
    );
  } catch (error) {
    console.log("error", error);
    errorResponse(res, 500);
  }
};

module.exports = {
  withdrawOrAddFundsToLadder,
};
