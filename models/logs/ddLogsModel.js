// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model, Op } = require("sequelize");
// const { dd_registrations } = require("../user/userModel");

// const dd_logs = sequelizeInstance.define(
//   "dd_logs",
//   {
//     log_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//       references: {
//         model: dd_registrations,
//         key: "reg_id",
//       },
//     },
//     // timestamp: {
//     //   type: "TIMESTAMP",
//     //   defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
//     //   allowNull: false,
//     // },
//     log_action: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     log_status: {
//       type: DataTypes.ENUM("SUCCESS", "FAILURE"),
//       allowNull: false,
//     },
//     ip_address: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     request_time: {
//       type: DataTypes.TIME,
//       allowNull: false,
//     },
//     response_time: {
//       type: DataTypes.TIME,
//       allowNull: false,
//     },
//     request_json: {
//       type: DataTypes.JSON,
//       allowNull: false,
//     },
//     response_json: {
//       type: DataTypes.JSON,
//       allowNull: false,
//     },
//   },
//   {
//     timestamps: true,
//     tableName: "dd_logs",
//   }
// );

// module.exports = { dd_logs };

// //log_id	timestamp	user_id	action	status	ip_address
