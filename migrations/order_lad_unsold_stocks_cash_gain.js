"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn(
      "dd_orders",
      "order_lad_unsold_stocks_cash_gain",
      {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: true,
      }
    );
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn(
      "dd_orders",
      "order_lad_unsold_stocks_cash_gain"
    );
  },
};
