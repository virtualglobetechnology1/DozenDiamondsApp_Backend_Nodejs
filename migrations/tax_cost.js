"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const tables = [
      "dd_trades",
      "dd_orders",
      "dd_ladders_implementation",
      "dd_positions",
    ];

    for (const table of tables) {
      await queryInterface.addColumn(table, "total_tax_cost", {
        type: Sequelize.DECIMAL,
        allowNull: true,
      });
    }
  },

  down: async (queryInterface, Sequelize) => {
    const tables = [
      "dd_trades",
      "dd_orders",
      "dd_ladders_implementation",
      "dd_positions",
    ];

    for (const table of tables) {
      await queryInterface.removeColumn(table, "total_tax_cost");
    }
  },
};
