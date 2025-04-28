"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn("dd_orders", "order_settled_trade_units", {
      type: Sequelize.INTEGER,
      allowNull: true,
    });

    await queryInterface.addColumn("dd_orders", "order_unsettled_trade_units", {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn("dd_orders", "order_settled_trade_units");
    await queryInterface.removeColumn(
      "dd_orders",
      "order_unsettled_trade_units"
    );
  },
};
