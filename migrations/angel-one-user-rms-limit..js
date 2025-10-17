"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("angel_one_user_rms_limit", {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      reg_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "dd_registrations", // 👈 foreign key reference
          key: "reg_id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      net: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: false,
      },
      availablecash: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: false,
      },
      availableintradaypayin: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      availablelimitmargin: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      collateral: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      m2munrealized: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      m2mrealized: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      utiliseddebits: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      utilisedspan: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      utilisedoptionpremium: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      utilisedholdingsales: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      utilisedexposure: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      utilisedturnover: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      utilisedpayout: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("angel_one_user_rms_limit");
  },
};
