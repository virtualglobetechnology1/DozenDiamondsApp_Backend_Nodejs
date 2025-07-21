"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      "dd_user_account_details",
      "account_brokerage",
      {
        type: Sequelize.DECIMAL(13, 2),
        allowNull: true,
      }
    );

    await queryInterface.addColumn(
      "dd_user_account_details",
      "account_other_charges",
      {
        type: Sequelize.DECIMAL(13, 2),
        allowNull: true,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn(
      "dd_user_account_details",
      "account_brokerage"
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn(
      "dd_user_account_details",
      "account_other_charges"
    );
  },
};
