"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("dd_cron_logger", {
      cron_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      message: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
    }, {
      tableName: "dd_cron_logger",
      timestamps: true,
      charset: "utf8mb4",
      collate: "utf8mb4_0900_ai_ci",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("dd_cron_logger");
  },
};
