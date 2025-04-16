/* 
Author: Saif Rahman
Date: 14 April 2025
To Do:
Add the following parameters in order table at a ladder level when order is executed
cash left ../
lad_current_quantity ../ 
realized profit it is already there
cash Needed  ../
no of orders
Add a check for the position parameters the above on with the order so here we are order of ladders of the position add it and then check if it is wrong send a error email

Write a sequilize migration for the order_lad_cash_left decimal in table dd_orders and order_lad_cash_needed
*/

// write sequilize
"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn("dd_orders", "order_lad_cash_left", {
      type: Sequelize.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0.0,
    });

    await queryInterface.addColumn("dd_orders", "order_lad_cash_needed", {
      type: Sequelize.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0.0,
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn("dd_orders", "order_lad_cash_left");
    await queryInterface.removeColumn("dd_orders", "order_lad_cash_needed");
  },
};

// code
const { Op } = require("sequelize");
const {
  dd_orders,
  dd_positions,
  dd_ladders_implementation,
} = require("./models"); // Adjust path as needed

async function codeExample(orderId) {
  try {
    // 1. Fetch the order
    const order = await dd_orders.findByPk(orderId);
    if (!order) throw new Error(`Order with ID ${orderId} not found`);

    // 2. Fetch all orders under the same ladder
    const ladderOrders = await dd_orders.findAll({
      where: {
        order_ladder_id: order.order_ladder_id,
      },
    });

    // 3. Calculate ladder-level parameters
    const cashLeft = ladderOrders.reduce(
      (sum, o) => sum + parseFloat(o.order_lad_cash_left || 0),
      0
    );
    const cashNeeded = ladderOrders.reduce(
      (sum, o) => sum + parseFloat(o.order_lad_cash_needed || 0),
      0
    );
    const realizedProfit = ladderOrders.reduce(
      (sum, o) => sum + parseFloat(o.order_realized_profit || 0),
      0
    );
    const numberOfOrders = ladderOrders.length;

    // 4. Update current order with ladder-level aggregates
    await order.update({
      order_lad_cash_left: cashLeft.toFixed(2),
      order_lad_cash_needed: cashNeeded.toFixed(2),
    });

    // 5. Fetch associated ladder and position
    const ladder = await dd_ladders_implementation.findByPk(
      order.order_ladder_id
    );
    if (!ladder)
      throw new Error(`Ladder with ID ${order.order_ladder_id} not found`);

    const position = await dd_positions.findByPk(ladder.lad_position_id);
    if (!position)
      throw new Error(`Position with ID ${ladder.lad_position_id} not found`);

    // 6. Validate against position data
    let errorMessage = "";

    if (parseFloat(position.postn_cash_left) !== parseFloat(cashLeft)) {
      errorMessage += `Cash Left mismatch. Position: ${position.postn_cash_left}, Ladder: ${cashLeft}\n`;
    }

    if (parseFloat(position.postn_cash_needed) !== parseFloat(cashNeeded)) {
      errorMessage += `Cash Needed mismatch. Position: ${position.postn_cash_needed}, Ladder: ${cashNeeded}\n`;
    }

    if (
      parseFloat(position.postn_realized_profit || 0) !==
      parseFloat(realizedProfit)
    ) {
      errorMessage += `Realized Profit mismatch. Position: ${position.postn_realized_profit}, Ladder: ${realizedProfit}\n`;
    }

    if (position.postn_number_of_ladders !== numberOfOrders) {
      errorMessage += `Order count mismatch. Position: ${position.postn_number_of_ladders}, Ladder: ${numberOfOrders}\n`;
    }

    // 7. Send error email if any mismatch found (stubbed here)
    if (errorMessage) {
      console.error("Validation Error:\n" + errorMessage);
      // TODO: Replace with real email sending logic
      // sendErrorEmail('order-validation@dozendiamonds.com', 'Order-Ladder Validation Failed', errorMessage);
    }
  } catch (error) {
    console.error("Error in codeExample:", error.message);
    // Optionally send an alert email here too
  }
}

module.exports = { codeExample };
