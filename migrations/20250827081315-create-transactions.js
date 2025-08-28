'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("dd_transactions", {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "dd_registrations",
          key: "reg_id",
        },
      },
      ticker_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "dd_new_ticker_list",
          key: "ticker_id",
        },
      },
      ladder_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: "dd_ladders_implementation",
          key: "lad_id",
        },
      },
      order_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: "dd_orders",
          key: "order_id",
        },
      },
      stock_bought: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      stock_own: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      price: {
        type: Sequelize.DECIMAL(30, 2),
        allowNull: false,
      },
      cash_gain: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: false,
      },
      cash_left: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: false,
      },
      brokerage_and_taxes: {
        type: Sequelize.DECIMAL(20, 2),
        allowNull: false,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn("NOW"),
      },
      description: {
        type: Sequelize.STRING,
        allowNull: true,
        defaultValue: "Trades Executed",
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("Users");
  },
};
