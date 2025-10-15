"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("dd_ladders_implementation", "lad_account_value", {
      type: Sequelize.DECIMAL(13, 2),
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("dd_ladders_implementation", "lad_account_value");
  },
};
