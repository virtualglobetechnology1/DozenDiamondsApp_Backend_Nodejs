"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn("dd_positions", "postn_last_traded_price", {
      type: Sequelize.FLOAT,
      allowNull: true, // or false if required
      defaultValue: 0, // optional
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn(
      "dd_positions",
      "postn_last_traded_price"
    );
  },
};
