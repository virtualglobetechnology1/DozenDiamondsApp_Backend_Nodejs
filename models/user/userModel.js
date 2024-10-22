// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model, Op } = require("sequelize");
// const { dd_sub_account } = require("../../models/subAccount/subAccountModel");
// const dd_registrations = sequelizeInstance.define(
//   "dd_registrations",
//   {
//     reg_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     reg_username: {
//       type: DataTypes.STRING(256),
//     },
//     reg_email: {
//       type: DataTypes.STRING(100),
//     },
//     reg_password: {
//       type: DataTypes.STRING(256),
//     },
//     reg_mobile: {
//       type: DataTypes.STRING(50),
//     },
//     reg_mpin: {
//       type: DataTypes.STRING(10),
//     },
//     reg_status: {
//       type: DataTypes.STRING(100),
//     },
//     reg_multiple_ladder_support: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//     },
//     reg_trading_status: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//     },
//     reg_datetime: {
//       type: "TIMESTAMP",
//     },
//     reg_token: {
//       type: DataTypes.TEXT("long"),
//     },
//     reg_pass_reset_token: {
//       type: DataTypes.TEXT("long"),
//       defaultValue: "",
//     },
//     reg_pass_reset_token_exp: {
//       type: DataTypes.DATE,
//       defaultValue: null,
//     },
//     reg_otp: {
//       type: DataTypes.TEXT("long"),
//       defaultValue: null,
//     },
//     reg_email_verify: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//     },
//     reg_user_city: {
//       type: DataTypes.STRING,
//       defaultValue: null,
//     },
//     created_from: {
//       type: DataTypes.ENUM("WEB", "MOBILE"),
//       defaultValue: "MOBILE",
//     },
//     web_token: {
//       type: DataTypes.STRING,
//     },
//     email_verify_count: {
//       type: DataTypes.INTEGER,
//     },
//   },
//   {
//     tableName: "dd_registrations",
//     timestamps: false,
//   }
// );

// const dd_selected_stocks = sequelizeInstance.define(
//   "dd_selected_stocks",
//   {
//     ss_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     ss_reg_id: {
//       type: DataTypes.INTEGER,
//     },
//     ss_stocks: {
//       type: DataTypes.INTEGER,
//     },
//     ss_order_id: {
//       type: DataTypes.INTEGER,
//     },
//     ss_stock_qnty: {
//       type: DataTypes.INTEGER,
//     },
//     ss_allocated_amount: {
//       type: DataTypes.INTEGER,
//     },
//     ss_simulated_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0,
//     },
//     ss_created_at: {
//       type: "TIMESTAMP",
//       defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
//     },
//     ss_symbol: {
//       type: DataTypes.STRING,
//       defaultValue: null,
//     },
//     ss_ltp_provided_by_broker: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: null,
//     },
//   },
//   {
//     tableName: "dd_selected_stocks",
//     timestamps: false,
//   }
// );
// const dd_user_stock_draft = sequelizeInstance.define(
//   "dd_user_stock_draft",
//   {
//     drf_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     drf_user_reg_id: {
//       type: DataTypes.INTEGER,
//     },
//     drf_user_stocks: {
//       type: DataTypes.INTEGER,
//     },
//     drf_order_id: {
//       type: DataTypes.INTEGER,
//     },
//     drf_stock_qnty: {
//       type: DataTypes.INTEGER,
//     },
//     drf_allocated_amount: {
//       type: DataTypes.INTEGER,
//     },
//     drf_stock_current_price: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0,
//     },
//     drf_created_at: {
//       type: "TIMESTAMP",
//       defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
//     },
//     drf_stock_symbol: {
//       type: DataTypes.STRING,
//       defaultValue: null,
//     },
//     drf_stock_ltp: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: null,
//     },
//   },
//   {
//     tableName: "dd_user_stock_draft",
//     timestamps: false,
//   }
// );
// const dd_user_order_rebalance_draft = sequelizeInstance.define(
//   "dd_user_order_rebalance_draft",
//   {
//     rbd_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     rbd_user_reg_id: {
//       type: DataTypes.INTEGER,
//     },
//     rbd_rebalance_frequency: {
//       type: DataTypes.STRING(25),
//     },
//     rbd_timestamp: {
//       type: DataTypes.DATE,
//       defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
//     },
//   },
//   {
//     tableName: "dd_user_order_rebalance_draft",
//     timestamps: false,
//   }
// );

// dd_registrations.hasMany(dd_sub_account, {
//   foreignKey: "reg_id",
//   as: "subAccount",
// });
// // dd_sub_account.belongsTo(dd_registrations ,{foreignKey:"reg_id" ,as:"user"});
// // dd_registrations.hasMany("dd_sub_account", { foreignKey: "sub_acc_id" })
// // sub_accounts.belongsTo("dd_registrations",{foreignKey:"sub_acc_id"})
// // dd_registrations.associations = (models) => {

// //     dd_registrations.hasMany(sub_accounts,{foreignKey:"reg_id" ,as:"sub_accounts"})
// // }

// module.exports = {
//   dd_registrations,
//   Op,
//   dd_selected_stocks,
//   dd_user_order_rebalance_draft,
// };
