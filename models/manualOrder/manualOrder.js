// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const manual_buy_order = sequelizeInstance.define(
//   "dd_manual_buy_order",
//   {
//     m_opo_buy_id: {
//       type: DataTypes.INTEGER,
//       autoIncrement: true,
//       primaryKey: true,
//     },
//     m_opo_buy_unit: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     m_opo_buy_stock_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     m_opo_buy_ladder_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     m_opo_buy_entry: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },

//     m_opo_buy_order_cost: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     m_opo_buy_remaining_cash: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     m_opo_buy_step_size: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     m_opo_buy_ticket_num: {
//       type: DataTypes.STRING(100),
//       allowNull: false,
//     },
//     m_opo_def_buy_qty: {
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
//   },
//   {
//     timestamps: true,
//     tableName: "dd_manual_buy_order",
//   }
// );
// const manual_sell_order = sequelizeInstance.define(
//   "dd_manual_sell_order",
//   {
//     m_opo_sell_id: {
//       type: DataTypes.INTEGER,
//       autoIncrement: true,
//       primaryKey: true,
//     },
//     m_opo_sell_unit: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     m_opo_sell_stock_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     m_opo_sell_ladder_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     m_opo_sell_entry: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },

//     m_opo_sell_order_return: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     m_opo_sell_remaining_cash: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     m_opo_sell_step_size: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     m_opo_sell_ticket_num: {
//       type: DataTypes.STRING(100),
//       allowNull: false,
//     },
//     m_opo_def_sell_qty: {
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
//   },
//   {
//     timestamps: true,
//     tableName: "dd_manual_sell_order",
//   }
// );

// module.exports = { manual_buy_order, manual_sell_order };
