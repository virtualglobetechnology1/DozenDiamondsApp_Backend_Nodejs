// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const temp_user_executed_trad = sequelizeInstance.define(
//   "dd_user_temp_trad",
//   {
//     trad_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     trad_current_price: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     trad_target_price: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },

//     trad_minimum_price: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//     trad_ibq: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     trad_initial_purchase_price: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//     trad_stock_bought_after_initial_purchase: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//     trad_default_buy_sell_qty: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     trad_initial_purchase_cost: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//     trad_cash_for_ladder: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//     trad_lad_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     trad_lad_ticker: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     trad_status: {
//       type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
//       allowNull: false,
//     },
//     trad_max_purchase_cost: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//     trad_trade_price: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//     trad_step_size: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//     trad_allocated_cash: {
//       type: DataTypes.DOUBLE(7, 2),
//       allowNull: false,
//     },
//   },
//   {
//     timestamps: true,
//     tableName: "dd_user_temp_trad",
//   }
// );

// module.exports = { temp_user_executed_trad };
