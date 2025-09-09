"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("dd_ladders_implementation", "lad_current_status", {
      type: Sequelize.ENUM("CURRENT", "MODIFIED"),
      allowNull: false,
      defaultValue: "CURRENT",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("dd_ladders_implementation", "lad_current_status");
  },
};
