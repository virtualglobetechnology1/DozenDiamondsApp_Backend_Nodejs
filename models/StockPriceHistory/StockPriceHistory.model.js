
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const { sequelizeInstance } = require("../../util/database");

const StockPriceHistory = sequelizeInstance.define('dd_stock_price_history', {
  stock_id: {  // Renamed column
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  ticker_name: {
    type: DataTypes.STRING(255),
    allowNull: false, // You can adjust whether this field is required
  },
  timestamp: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  ticker_exchange: {
    type: DataTypes.ENUM('NSE', 'BSE', 'NASDAQ', 'NYSE'),
    allowNull: false,
  },
  stock_price:{
    type: DataTypes.DECIMAL(10, 2),  // DECIMAL with 2 decimal points for price
    allowNull: false, 
  },
  stock_security_code: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  stock_isin_no: {
    type: DataTypes.STRING(255),
    allowNull: true,  // Allowing null because ISIN might not always be available
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  updated_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'dd_stock_price_history',  // Explicit table name in case it's not pluralized automatically
  timestamps: false,  // Disable Sequelize's automatic handling of timestamps
});

module.exports = StockPriceHistory;