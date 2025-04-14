const { dd_ladders_implementation } = require("./models/ladder/ladderModels");
const { dd_orders } = require("./models/order/orderModel");

async function fillTheDatabase() {
  try {
    const allLadders = await dd_ladders_implementation.findAll();

    for (let ladder of allLadders) {
      const allOrders = await dd_orders.findAll({
        attributes: ["order_id", "order_status"],
        where: { order_ladder_id: ladder.lad_id },
      });

      const openOrders = allOrders.filter(
        (order) => order.order_status === "OPEN"
      );
      const executedOrders = allOrders.filter(
        (order) => order.order_status === "CLOSED"
      );

      const countOfOpenOrders = openOrders.length;
      const countOfExecutedOrders = executedOrders.length;

      const updated = await dd_ladders_implementation.update(
        {
          lad_open_orders: countOfOpenOrders,
          lad_executed_orders: countOfExecutedOrders,
        },
        {
          where: { lad_id: ladder.lad_id },
        }
      );
      console.log("updated:", updated);
    }
  } catch (err) {
    console.error("Error in fillTheDatabase:", err);
  }
}

// fillTheDatabase();
