'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('angel_one_raw_trade_book', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      exchange: {
        type: Sequelize.STRING(10),
        allowNull: false,
      },
      producttype: {
        type: Sequelize.STRING(50),
      },
      tradingsymbol: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      instrumenttype: {
        type: Sequelize.STRING(50),
      },
      symbolgroup: {
        type: Sequelize.STRING(10),
      },
      strikeprice: {
        type: Sequelize.DECIMAL(10, 2),
        defaultValue: -1,
      },
      optiontype: {
        type: Sequelize.STRING(10),
      },
      expirydate: {
        type: Sequelize.STRING(20),
      },
      marketlot: {
        type: Sequelize.INTEGER,
        defaultValue: 1,
      },
      precision: {
        type: Sequelize.INTEGER,
        defaultValue: 2,
      },
      multiplier: {
        type: Sequelize.INTEGER,
        defaultValue: -1,
      },
      tradevalue: {
        type: Sequelize.DECIMAL(15, 2),
      },
      transactiontype: {
        type: Sequelize.STRING(10),
        allowNull: false,
      },
      fillprice: {
        type: Sequelize.DECIMAL(10, 2),
      },
      fillsize: {
        type: Sequelize.INTEGER,
      },
      orderid: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      fillid: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      filltime: {
        type: Sequelize.STRING(20),
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('angel_one_raw_trade_book');
  },
};
