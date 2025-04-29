"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("dd_user_activity", "ist_timestamp", {
      type: Sequelize.DATE,
      allowNull: true,
    });

    await queryInterface.addColumn("dd_user_activity", "ist_date", {
      type: Sequelize.DATEONLY,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("dd_user_activity", "ist_timestamp");
    await queryInterface.removeColumn("dd_user_activity", "ist_date");
  },
};
