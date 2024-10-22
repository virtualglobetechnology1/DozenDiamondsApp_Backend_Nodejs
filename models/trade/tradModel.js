// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model } = require("sequelize");

// const dd_trades = sequelizeInstance.define(
//   "dd_trades",
//   {
//     trade_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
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
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     trade_rupee_away: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: true,
//       allowNull: false,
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
//       allowNull: false,
//       defaultValue: null,
//     },
//     security_code: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//   },
//   {
//     timestamps: true,
//     tableName: "dd_trades",
//   }
// );

// module.exports = { dd_trades };
