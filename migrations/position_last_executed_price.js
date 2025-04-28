"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Rename the column
    await queryInterface.renameColumn(
      "dd_positions",
      "postn_last_traded_price",
      "postn_last_executed_price"
    );

    // Change the data type to DECIMAL
    await queryInterface.changeColumn(
      "dd_positions",
      "postn_last_executed_price",
      {
        type: Sequelize.DECIMAL(20, 6), // You can adjust precision and scale
        allowNull: true,
        defaultValue: 0,
      }
    );
  },

  down: async (queryInterface, Sequelize) => {
    // Revert data type back to FLOAT
    await queryInterface.changeColumn(
      "dd_positions",
      "postn_last_executed_price",
      {
        type: Sequelize.FLOAT,
        allowNull: true,
        defaultValue: 0,
      }
    );

    // Rename the column back to original
    await queryInterface.renameColumn(
      "dd_positions",
      "postn_last_executed_price",
      "postn_last_traded_price"
    );
  },
};
