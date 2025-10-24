// your Sequelize instance
const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

 const angel_one_brokerage_summary = sequelizeInstance.define(
    'angel_one_brokerage_summary',
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      reg_id: DataTypes.INTEGER,
      order_id: DataTypes.STRING,
      symbol_name: DataTypes.STRING,
      token: DataTypes.STRING,
      exchange: DataTypes.STRING,
      transaction_type: DataTypes.STRING,
      product_type: DataTypes.STRING,
      quantity: DataTypes.INTEGER,
      price: DataTypes.FLOAT,
      trade_value: DataTypes.FLOAT,
      total_charges: DataTypes.FLOAT,
      net_value: DataTypes.FLOAT,
      charges_breakup: DataTypes.JSON,
      order_json_data: DataTypes.JSON,
    },
    {
      tableName: 'angel_one_brokerage_summary',
      timestamps: true,
    }
  );

module.exports = angel_one_brokerage_summary;

