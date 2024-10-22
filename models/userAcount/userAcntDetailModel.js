// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model, Op } = require("sequelize");

// const dd_user_account_details = sequelizeInstance.define(
//   "dd_user_accunt_detail",
//   {
//     usr_accunt_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     account_nva: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0,
//     },
//     account_tca: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: true,
//     },
//     account_unrealized_p_or_l: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0,
//     },
//     account_realized_profit: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0,
//     },
//     account_balance: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: true,
//     },
//     account_position_value: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0,
//     },
//     account_unsettled_trades_count: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0,
//     },
//     account_open_orders_count: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: true,
//     },
//     account_cash_left: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: true,
//     },
//     account_open_trade_gain: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: true,
//     },
//     account_cash_deposit: {
//       type: DataTypes.DECIMAL(10, 2),
//       allowNull: true,
//     },
//     //     act_timestamp: {
//     //     type: 'TIMESTAMP',
//     //     defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
//     //     allowNull: false
//     //   },
//     //     createdAt: {
//     //     type: 'TIMESTAMP',
//     //     defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
//     //     allowNull: false
//     //   },
//     //   updatedAt: {
//     //     type: 'TIMESTAMP',
//     //     defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
//     //     allowNull: false
//     //   }
//   },
//   {
//     timestamps: true,
//     tableName: "dd_user_accunt_detail",
//   }
// );

// module.exports = { dd_user_account_details };
