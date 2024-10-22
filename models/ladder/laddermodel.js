// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model, Op } = require("sequelize");

// const user_ladder = sequelizeInstance.define(
//   "dd_user_ladder",
//   {
//     lad_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     lad_ladder_name: {
//       type: DataTypes.STRING,
//       defaultValue: "001",
//       allowNull: true,
//     },
//     lad_ticker: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     lad_initial_buy_quantity: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     lad_initial_purchase_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_target_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_default_buy_sell_quantity: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     lad_minimum_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0,
//     },
//     lad_status: {
//       type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
//       defaultValue: "INACTIVE",
//     },
//     lad_market_order: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//     },
//     lad_cash_needed: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_max_purchase_cash_gain: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_cash_left: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_cash_initial_allocated: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_stocks_bought_after_inital_purchase: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     lad_cash_gain_for_new_stock: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_cash_gain_for_all_stock: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_cash_gain_for_initial_purchase: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_step_size: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: false,
//     },
//     lad_reinvest_extra_cash: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//     },
//     lad_trading_status: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//     },
//     is_deleted: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//     },
//     lad_created_at: {
//       type: "TIMESTAMP",
//       defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
//     },
//     security_code: {
//       type: DataTypes.STRING,
//       defaultValue: null,
//     },
//     exchange_type: {
//       type: DataTypes.STRING,
//       defaultValue: "BSE",
//     },
//     lad_trading_mode: {
//       type: DataTypes.STRING,
//       defaultValue: "simulation",
//     },
//     lad_last_trade_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: null,
//     },
//     lad_last_trade_order_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: null,
//     },
//     lad_num_of_steps_above_initial: {
//       type: DataTypes.INTEGER,
//       defaultValue: 0,
//     },
//     recent_trade_id: {
//       type: DataTypes.INTEGER,
//       defaultValue: null,
//     },
//   },
//   {
//     timestamps: true,
//     tableName: "dd_user_ladder",
//   }
// );

// module.exports = { user_ladder };

// //Gajbhiye
