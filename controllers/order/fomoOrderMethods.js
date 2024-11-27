const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const { dd_selected_stocks } = require("../../util/associations.js");
const { findTickerPriceByLadIdFromDB } = require("../reuse/reusableMethods.js");
const { dd_orders } = require("../../models/order/orderModel.js");
const { executeOrderForSimulation, createOrder } = require("./orderMethods.js");
const ladder = require("../../validation/ladder.js");
const { Op } = require("sequelize");
const { modifyLadder } = require("../ladder/ladderMethods.js");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel.js");

const executePartialSellOrder = async (
  cashWithdrawn,
  currentPrice,
  stocks_to_be_sold,
  new_initial_buy_quantity,
  new_order_size,
  new_step_size,
  new_cash_needed,
  lad_id,
  lad_user_id,
  time,
  res
) => {
  try {
    console.log(
      "executePartialBuyOrder",
      cashWithdrawn,
      lad_id,
      lad_user_id,
      currentPrice,
      stocks_to_be_sold,
      time
    );
    const user_id = lad_user_id;

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_user_id: user_id,
        lad_id: lad_id,
      },
    });
    if (ladderDetails.lad_initial_buy_executed != 1) {
      const ladderObject = {
        lad_initial_buy_quantity: new_initial_buy_quantity,
        lad_step_size: new_step_size,
        lad_default_buy_sell_quantity: new_order_size,
        lad_cash_needed:
          new_cash_needed + currentPrice * new_initial_buy_quantity,
        lad_cash_allocated:
          new_cash_needed + currentPrice * new_initial_buy_quantity,
      };
      modifyLadder(lad_id, user_id, ladderObject);
      await dd_user_account_details.increment(
        {
          account_unallocated_cash: cashWithdrawn,
          account_cash_for_new_ladders: cashWithdrawn,
        },

        {
          where: {
            account_user_id: user_id,
          },
        }
      );
    } else {
      const orderDetails = await dd_orders.findOne({
        where: {
          order_user_id: user_id,
          order_ladder_id: lad_id,
          order_follow_up: "FomoSellOrder",
        },
      });
      console.log(orderDetails);
      if (!orderDetails) {
        let buyOrderObject = {
          order_type: "Sell",
          order_status: "OPEN",
          order_user_id: user_id,
          order_position_id: ladderDetails.lad_position_id,
          order_automated: true,
          order_open_price: currentPrice,
          order_trading_mode: ladderDetails.lad_trading_mode,
          order_units: -stocks_to_be_sold,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: ladderDetails.lad_exchange,
          order_ticker_id: ladderDetails.lad_ticker_id,
          order_stock_name: ladderDetails.lad_ticker,
          order_ladder_id: ladderDetails.lad_id,
          order_follow_up: "FomoSellOrder",
        };

        //create order
        const sellOrderDetails = await createOrder(
          buyOrderObject,
          ladderDetails.lad_trading_mode,
          res
        );
        const orderList = await dd_orders.findAll({
          where: {
            order_user_id: user_id,
            order_status: "OPEN",
            order_ladder_id: lad_id,
            order_trading_mode: ladderDetails.lad_trading_mode,
            // order_follow_up: "Buy&Sell",
            [Op.or]: [
              { order_follow_up: "Buy&Sell" },
              { order_follow_up: "FomoSellOrder" },
            ],
          },
          raw: true,
        });
        console.log("orderList is here ", orderList);
        const rejectedOrders = await executeOrderForSimulation(
          orderList,
          false,
          res,
          user_id,
          ladderDetails.lad_trading_mode,
          false
        );
      }
    }
  } catch (err) {
    console.log("error in fomoOrderMethods", err);
    throw err;
  }
};

const executePartialBuyOrder = async (
  cashAdded,
  lad_id,
  lad_user_id,
  currentPrice,
  new_initial_buy_quantity,
  stocks_to_be_bought,
  new_cash_needed,
  new_step_size,
  new_order_size,
  time,
  res
) => {
  try {
    console.log(
      "executePartialBuyOrder",
      cashAdded,
      lad_id,
      lad_user_id,
      currentPrice,
      stocks_to_be_bought,
      time
    );
    const user_id = lad_user_id;

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_user_id: user_id,
        lad_id: lad_id,
      },
    });

    if (ladderDetails.lad_initial_buy_executed != 1) {
      const ladderObject = {
        lad_initial_buy_quantity: new_initial_buy_quantity,
        lad_step_size: new_step_size,
        lad_default_buy_sell_quantity: new_order_size,
        lad_cash_needed:
          new_cash_needed + currentPrice * new_initial_buy_quantity,
        lad_cash_allocated:
          new_cash_needed + currentPrice * new_initial_buy_quantity,
      };
      modifyLadder(lad_id, user_id, ladderObject);
      await dd_user_account_details.decrement(
        {
          account_unallocated_cash: cashAdded,
          account_cash_for_new_ladders: cashAdded,
        },
        {
          where: {
            account_user_id: user_id,
          },
        }
      );
    } else {
      const old_lad_cash_allocated = await dd_ladders_implementation.findOne({
        attributes: ["lad_cash_allocated"],
        where: {
          lad_id: lad_id,
          lad_user_id: user_id,
        },
      });
      const ladderObject = {
        lad_step_size: new_step_size,
        lad_default_buy_sell_quantity: new_order_size,
        lad_cash_needed: new_cash_needed,
        lad_cash_allocated:
          new_cash_needed +
          old_lad_cash_allocated +
          currentPrice * stocks_to_be_bought,
      };
      modifyLadder(lad_id, user_id, ladderObject);
      await dd_user_account_details.decrement(
        {
          account_unallocated_cash: cashAdded,
          account_cash_for_new_ladders: cashAdded,
        },
        {
          where: {
            account_user_id: user_id,
          },
        }
      );
      const buySellOrderDetails = await dd_orders.findAll({
        where: {
          order_user_id: user_id,
          order_status: "OPEN",
          order_ladder_id: lad_id,
          order_follow_up: "Buy&Sell",
        },
      });

      if (buySellOrderDetails.length > 0) {
        const updatePromises = buySellOrderDetails.map((order) =>
          dd_orders.update(
            {
              order_status: "CANCELED",
            },
            {
              where: {
                order_id: order.order_id,
              },
            }
          )
        );
      }

      const orderDetails = await dd_orders.findOne({
        where: {
          order_user_id: user_id,
          order_ladder_id: lad_id,
          order_follow_up: "FomoBuyOrder",
        },
      });
      console.log(orderDetails);
      if (!orderDetails) {
        let buyOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_user_id: user_id,
          order_position_id: ladderDetails.lad_position_id,
          order_automated: true,
          order_open_price: currentPrice,
          order_trading_mode: ladderDetails.lad_trading_mode,
          order_units: stocks_to_be_bought,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: ladderDetails.lad_exchange,
          order_ticker_id: ladderDetails.lad_ticker_id,
          order_stock_name: ladderDetails.lad_ticker,
          order_ladder_id: ladderDetails.lad_id,
          order_follow_up: "FomoBuyOrder",
        };

        //create order
        const buyOrderDetails = await createOrder(
          buyOrderObject,
          ladderDetails.lad_trading_mode,
          res
        );
        const orderList = await dd_orders.findAll({
          where: {
            order_user_id: user_id,
            order_status: "OPEN",
            order_ladder_id: lad_id,
            order_trading_mode: ladderDetails.lad_trading_mode,
            // order_follow_up: "Buy&Sell",
            [Op.or]: [
              { order_follow_up: "Buy&Sell" },
              { order_follow_up: "FomoBuyOrder" },
            ],
          },
          raw: true,
        });
        console.log("orderList is here ", orderList);
        const rejectedOrders = await executeOrderForSimulation(
          orderList,
          false,
          res,
          user_id,
          ladderDetails.lad_trading_mode,
          false
        );
        console.log("here is your rejectedOrder ", rejectedOrders);
      }
    }
  } catch (err) {
    console.log("error in fomoOrderMethods", err);
    throw err;
  }
};

module.exports = {
  executePartialBuyOrder,
  executePartialSellOrder,
};
