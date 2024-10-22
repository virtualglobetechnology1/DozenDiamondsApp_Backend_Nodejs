// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const manual_exe_trade = sequelizeInstance.define(
//   "dd_manual_exe_trade",
//   {
//     m_trade_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     m_trade_total_units: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     m_trade_ticker: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     m_trade_ladder_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     m_trade_execution_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     m_trade_type: {
//       type: DataTypes.ENUM("BUY", "SELL"),
//       allowNull: false,
//     },
//     m_trade_delete: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//     },
//     m_trade_status: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: true,
//     },
//     m_trade_rupee_away: {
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
//   },
//   {
//     timestamps: true,
//     tableName: "dd_user_exe_trade",
//   }
// );

// module.exports = { manual_exe_trade };
