// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const open_order_sell = sequelizeInstance.define(
//   "dd_op_order_sell_entry",
//   {
//     opo_sell_id: {
//       type: DataTypes.INTEGER,

//       autoIncrement: true,
//       primaryKey: true,
//     },
//     opo_sell_unit: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     opo_sell_stock_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     opo_sell_lad_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     opo_sell_entry: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },

//     opo_cash_gain_after_order: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     opo_sell_remaining_cash: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     opo_sell_step_size: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     opo_sell_ticket_num: {
//       type: DataTypes.STRING(100),
//       allowNull: false,
//     },
//     opo_def_sell_qty: {
//       type: DataTypes.INTEGER,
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
//       type: DataTypes.STRING,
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
//     trade_id: {
//       type: DataTypes.INTEGER,
//       defaultValue: null
//     }
//   },
//   {
//     timestamps: true,
//     tableName: "dd_op_order_sell_entry",
//   }
// );

// module.exports = { open_order_sell };
