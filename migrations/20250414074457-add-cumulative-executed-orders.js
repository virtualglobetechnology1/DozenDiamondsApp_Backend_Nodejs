"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("dd_orders", "cumulative_executed_orders", {
      type: Sequelize.INTEGER,
      allowNull: true, // or false if you want NOT NULL
      defaultValue: 0, // Optional default
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn(
      "dd_orders",
      "cumulative_executed_orders"
    );
  },
};
