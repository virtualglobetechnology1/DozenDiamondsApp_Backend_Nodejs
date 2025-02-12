const cron = require("node-cron");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_registrations } = require("../../util/associations");
const { dd_orders } = require("../../models/order/orderModel");
const { fomoInitialBuyCash } = require("./fomoAlgo");
const { errorLogger } = require("../logs/errorLogger");

const cronForInitialBuyOrders = async () => {
  cron.schedule("*/10 * * * *", async () => {
    const time = new Date();
    console.log("running cron for the initial orders", time);
    try {
      const userIds = await dd_registrations.findAll({
        attributes: ["reg_id"],
        where: { reg_trading_status: 1 },
        raw: true,
      });

      const ladders = await Promise.all(
        userIds.map(async (userId) => {
          const laddersForUser = await dd_ladders_implementation.findAll({
            attributes: ["lad_id"],
            where: {
              isDeleteLadImp: false,
              lad_initial_buy_executed: false,
              lad_status: "ACTIVE",
              lad_user_id: userId.reg_id,
            },
            raw: true,
          });

          return laddersForUser.map((ladder) => ladder.lad_id);
        })
      );

      const flattenedLadders = ladders
        .flat()
        .filter((ladId) => ladId !== undefined);

      const openOrders = await dd_orders.findAll({
        where: {
          order_ladder_id: flattenedLadders,
          order_status: "OPEN",
          order_type: "BUY",
        },
        raw: true,
      });

      for (const order of openOrders) {
        const currentTime = new Date();
        const updatedAt = new Date(order.updatedAt); // Convert to Date object if it's a string
        const difference = (currentTime - updatedAt) / 60000;

        if (difference > 2) {
          await fomoInitialBuyCash(order);
        }
      }
    } catch (error) {
      errorLogger.error(`Error: in cronForInitialBuyOrder ${error}`);
      console.error("Error in cronForInitialBuyOrders:", error);
    }
  });
};

module.exports = { cronForInitialBuyOrders };
