// const { defaultValueSchemable } = require("sequelize/lib/utils");
// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const user_exe_trade = sequelizeInstance.define(
//   "dd_user_exe_trade",
//   {
//     trade_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     trade_previous_trade_id: {
//       type: DataTypes.INTEGER,

//       defaultValue: null
//     },
//     trade_total_units: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     trade_ticker: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     trade_ladder_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     trade_execution_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     trade_type: {
//       type: DataTypes.ENUM("BUY", "SELL", "MANUAL"),
//       allowNull: false,
//     },
//     trade_delete: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//     },
//     trade_status: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: true,
//     },
//     trade_rupee_away: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: true,
//     },
//     trade_ticket_num: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     is_replicated_trade: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//       allowNull: false,
//     },
//     lad_id: {
//       type: DataTypes.INTEGER,
//       defaultValue: null,
//     },
//     order_id: {
//       type: DataTypes.STRING,
//       defaultValue: null,
//     },
//     status: {
//       type: DataTypes.STRING,
//       defaultValue: "open",
//     },
//     security_code: {
//       type: DataTypes.STRING,
//       defaultValue: null,
//     },
//     exchange_type: {
//       type: DataTypes.STRING,
//       defaultValue: "BSE",
//     },
//     trading_mode: {
//       type: DataTypes.STRING,
//       defaultValue: "simulation"
//     },
//     modified_trade_total_unitss: {
//       type: DataTypes.INTEGER,
//       defaultValue: null
//     }
//   },
//   {
//     timestamps: true,
//     tableName: "dd_user_exe_trade",
//   }
// );

// module.exports = { user_exe_trade };
