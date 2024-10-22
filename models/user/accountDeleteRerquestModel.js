// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model, Op } = require("sequelize");
// const { dd_sub_account } = require("../../models/subAccount/subAccountModel");

// const dd_account_delete_request = sequelizeInstance.define(
//   "dd_account_delete_request",
//   {
//     reg_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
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
//     tableName: "dd_account_delete_request",
//     timestamps: true,
//   }
// );

// module.exports = {
//   dd_account_delete_request,
// };
