const { Op } = require("sequelize");
const { dd_ladders_implementation } = require("../models/ladder/ladderModels");
const { dd_orders } = require("../models/order/orderModel");

const modelPortfolioUserID = [3201, 3657, 3200, 3215, 3860, 3859];
async function changeOrdersCount() {
  try {
    for (let id of modelPortfolioUserID) {
      console.log("here is the user Id of the modelPortfolio: ", id);
      const ladders = await dd_ladders_implementation.findAll({
        attributes: ["lad_id"],
        where: {
          lad_user_id: id,
          lad_trading_mode: "REALTIME-PAPER",
          isDeleteLadImp: false,
        },
        raw: true,
      });
      for (let ladder of ladders) {
        console.log("here is the ladder id ", ladder.lad_id);
        const totalOrders = await dd_orders.findAll({
          where: {
            order_ladder_id: ladder.lad_id,
            order_status: "OPEN",
            order_follow_up: "Buy&Sell",
            isDeletedOrders: false,
          },
        });
        const updated = await dd_ladders_implementation.update(
          { lad_open_orders: totalOrders.length }, // ✅ Updated values go here
          {
            where: { lad_id: ladder.lad_id }, // ✅ Condition goes here
          }
        );

        console.log(
          "here is the length of the orders: ",
          totalOrders.length,
          "and",
          updated
        );
      }
    }
  } catch (err) {
    console.log("here is the err", err);
  }
}

async function orderLadderCurrentQuantity() {
  try {
    const allLadders = await dd_ladders_implementation.findAll({
      where: {
        isDeleteLadImp: false,
        lad_id: {
          [Op.gt]: 5148,
        },
      },
      raw: true,
    });
    for (let ladder of allLadders) {
      const orders = await dd_orders.findAll({
        where: { order_ladder_id: ladder.lad_id, isDeletedOrders: false },
        raw: true,
      });
      let checkForInitialBuy = true;
      let currentUnits = 0;
      console.log("here is the ladder id: ", ladder.lad_id);
      for (let order of orders) {
        // if (checkForInitialBuy) {
        //   if (order.order_closed_units == ladder.lad_initial_buy_quantity) {
        //     currentUnits = 0;
        //     checkForInitialBuy = false;
        //   }
        // } else {
        if (order.order_closed_units != 0) {
          currentUnits = currentUnits + order.order_closed_units;
        }

        const updated = await dd_orders.update(
          { order_lad_current_quantity: currentUnits },
          { where: { order_id: order.order_id } }
        );

        console.log(
          "here is the orderid ",
          order.order_id,
          "and here is the current Quantity",
          currentUnits,
          "updated or not",
          updated
        );
      }
    }
  } catch (err) {
    console.log("here is the error in the orderLadderCurrentQuantity: ", err);
  }
}

orderLadderCurrentQuantity();
