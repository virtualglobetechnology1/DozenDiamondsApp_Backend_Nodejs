"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn(
      "dd_ladders_implementation",
      "time_to_recover_investment_in_years",
      {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: true,
        defaultValue: 0.0,
      }
    );

    await queryInterface.addColumn(
      "dd_ladders_implementation",
      "time_to_recover_losses_in_days",
      {
        type: Sequelize.INTEGER,
        allowNull: true,
        defaultValue: 0,
      }
    );
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn(
      "dd_ladders_implementation",
      "time_to_recover_investment_in_years"
    );
    await queryInterface.removeColumn(
      "dd_ladders_implementation",
      "time_to_recover_losses_in_days"
    );
  },
};
