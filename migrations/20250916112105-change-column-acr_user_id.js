"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn("dd_user_activity", "act_user_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    // Rollback: set it back to NOT NULL
    await queryInterface.changeColumn("dd_user_activity", "act_user_id", {
      type: Sequelize.INTEGER,
      allowNull: false,
    });
  },
};
