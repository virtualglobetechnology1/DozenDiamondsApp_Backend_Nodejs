"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn("customer_support_list", "category", {
      type: Sequelize.STRING,
      allowNull: true, // Set to false if required
      after: "message", // optional: place it after a specific column
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn("customer_support_list", "category");
  },
};
