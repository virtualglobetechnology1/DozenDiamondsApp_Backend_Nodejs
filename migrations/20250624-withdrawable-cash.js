"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      "dd_user_account_details",
      "withdrawable_cash",
      {
        type: Sequelize.DECIMAL(13, 2),
        allowNull: true,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn(
      "dd_user_account_details",
      "withdrawable_cash"
    );
  },
};
