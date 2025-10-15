'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('dd_brokerage_and_taxes', {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      brokerage_charges: {
        type: Sequelize.DECIMAL(13, 2),
        allowNull: true,
        defaultValue: 0.0,
      },
      tax_and_other_charges: {
        type: Sequelize.DECIMAL(13, 2),
        allowNull: true,
        defaultValue: 0.0,
      },
      cumulative_charges: {
        type: Sequelize.DECIMAL(13, 2),
        allowNull: true,
        defaultValue: 0.0,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    }, {
      charset: 'utf8mb4',
      collate: 'utf8mb4_0900_ai_ci',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('dd_brokerage_and_taxes');
  },
};
