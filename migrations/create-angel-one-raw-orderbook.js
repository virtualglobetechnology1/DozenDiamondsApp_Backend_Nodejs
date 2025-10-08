'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('angel_one_raw_orderbook', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true
      },
      algoID: Sequelize.STRING,
      variety: Sequelize.STRING,
      ordertype: Sequelize.STRING,
      producttype: Sequelize.STRING,
      duration: Sequelize.STRING,
      price: Sequelize.FLOAT,
      triggerprice: Sequelize.FLOAT,
      quantity: Sequelize.STRING,
      disclosedquantity: Sequelize.STRING,
      squareoff: Sequelize.FLOAT,
      stoploss: Sequelize.FLOAT,
      trailingstoploss: Sequelize.FLOAT,
      tradingsymbol: Sequelize.STRING,
      transactiontype: Sequelize.STRING,
      exchange: Sequelize.STRING,
      symboltoken: Sequelize.STRING,
      ordertag: Sequelize.STRING,
      instrumenttype: Sequelize.STRING,
      strikeprice: Sequelize.FLOAT,
      optiontype: Sequelize.STRING,
      expirydate: Sequelize.STRING,
      lotsize: Sequelize.STRING,
      cancelsize: Sequelize.STRING,
      averageprice: Sequelize.FLOAT,
      filledshares: Sequelize.STRING,
      unfilledshares: Sequelize.STRING,
      orderid: Sequelize.STRING,
      text: Sequelize.STRING,
      status: Sequelize.STRING,
      orderstatus: Sequelize.STRING,
      updatetime: Sequelize.STRING,
      exchtime: Sequelize.STRING,
      exchorderupdatetime: Sequelize.STRING,
      fillid: Sequelize.STRING,
      filltime: Sequelize.STRING,
      parentorderid: Sequelize.STRING,
      uniqueorderid: Sequelize.STRING,
      exchangeorderid: Sequelize.STRING,
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('angel_one_raw_orderbook');
  }
};
