"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("dd_user_account_details", "account_cash_withdrawn", {
      type: Sequelize.DECIMAL(13, 2),
      allowNull: false,
      defaultValue: "0.00",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("dd_user_account_details", "account_cash_withdrawn");
  },
};
