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

changeOrdersCount();
