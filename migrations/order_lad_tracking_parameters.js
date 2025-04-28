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
