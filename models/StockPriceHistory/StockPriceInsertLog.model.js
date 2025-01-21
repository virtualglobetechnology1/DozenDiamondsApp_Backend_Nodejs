const { Sequelize, DataTypes } = require('sequelize');
const { sequelizeInstance } = require("../../util/database");

const StockPriceInsertLog = sequelizeInstance.define(
  'dd_stock_price_insertlog',
  {
    log_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    inserted_record_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    log_timestamp: {
      type: 'TIMESTAMP',
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      allowNull: false,
    },
    createdAt: {
      type: 'TIMESTAMP',
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      allowNull: false,
    },
    updatedAt: {
      type: 'TIMESTAMP',
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      allowNull: false,
    },
  },
  {
    timestamps: true,
    tableName: 'dd_stock_price_insertlog',
    schema: 'dozendiamonds', // Specify the schema
  }
);

module.exports = StockPriceInsertLog;
