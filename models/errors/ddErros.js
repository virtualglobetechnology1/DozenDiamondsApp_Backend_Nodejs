// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model, Op } = require("sequelize");
// const { dd_registrations } = require("../user/userModel");

// const dd_erros = sequelizeInstance.define(
//   "dd_erros",
//   {
//     error_id: {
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
//     timestamp: {
//       type: "TIMESTAMP",
//       defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
//       allowNull: false,
//     },
//     error_type: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     stack_trace: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     context: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//   },
//   {
//     timestamps: true,
//     tableName: "dd_erros",
//   }
// );

// module.exports = { dd_erros };

// //error_id	timestamp	error_type	stack_trace	context
