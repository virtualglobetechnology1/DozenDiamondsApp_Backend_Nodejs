"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn("dd_orders", "order_lad_cash_gain", {
      type: Sequelize.FLOAT,
      allowNull: true, // or false if required
      // optional
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn("dd_orders", "order_lad_cash_gain");
  },
};
