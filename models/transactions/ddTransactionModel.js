// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model, Op } = require("sequelize");
// const { dd_registrations } = require("../user/userModel");
// const { user_exe_trade } = require("../trad/exeTradeModel");

// const dd_transactions = sequelizeInstance.define(
//   "dd_transactions",
//   {
//     transaction_id: {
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
//     trade_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//       references: {
//         model: user_exe_trade,
//         key: "trade_id",
//       },
//     },
//     security_traded: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     quantity: {
//       type: DataTypes.DECIMAL(12, 2),
//       allowNull: false,
//     },
//     price: {
//       type: DataTypes.DECIMAL(12, 2),
//       allowNull: false,
//     },
//   },
//   {
//     timestamps: true,
//     tableName: "dd_transactions",
//   }
// );

// module.exports = { dd_transactions };

// //transaction_id	timestamp	buyer_id	seller_id	security_traded	quantity	price
