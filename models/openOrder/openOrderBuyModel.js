// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const open_order_buy = sequelizeInstance.define(
//   "dd_op_order_buy_entry",
//   {
//     opo_buy_id: {
//       type: DataTypes.INTEGER,

//       autoIncrement: true,
//       primaryKey: true,
//     },
//     opo_trade_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     opo_buy_unit: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     opo_buy_stock_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     opo_buy_ladder_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     opo_buy_entry: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     opo_cash_gain_after_order: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     opo_buy_remaining_cash: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     opo_buy_step_size: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     opo_buy_ticket_num: {
//       type: DataTypes.STRING(100),
//       allowNull: false,
//     },
//     opo_def_buy_qty: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     is_replicated_opo: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//       allowNull: false,
//     },
//     is_deleted: {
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
//       type: DataTypes.ENUM('open', 'closed', 'pending'),
//       defaultValue: "open",
//     },
//     security_code: {
//       type: DataTypes.STRING,
//       defaultValue: null,
//     },
//     exchange_type: {
//       type: DataTypes.STRING,
//       defaultValue: "BSE"
//     },
//     trading_mode: {
//       type: DataTypes.STRING,
//       defaultValue: "simulation"
//     },
//     opo_type: {
//       type: DataTypes.ENUM("buy", "sell"),
//       allowNull: false
//     },
//     opo_closed_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: true,
//       defaultValue: null
//     }
//   },
//   {
//     timestamps: true,
//     tableName: "dd_op_order_buy_entry",
//   }
// );

// module.exports = { open_order_buy };
