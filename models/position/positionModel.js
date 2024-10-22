// const { OPEN, CLOSED } = require("ws");
// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const position = sequelizeInstance.define(
//   "dd_position",
//   {
//     pos_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     pos_total_buy_qty: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     pos_stock_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     pos_lad_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     pos_status: {
//       type: DataTypes.ENUM("OPEN", "CLOSED"),
//       defaultValue: "OPEN",
//     },
//     lad_id: {
//       type: DataTypes.INTEGER,
//       defaultValue: null,
//     },
//     exchange_type: {
//       type: DataTypes.STRING,
//       defaultValue: "BSE",
//     },
//     trading_mode: {
//       type: DataTypes.STRING,
//       defaultValue: "simulation",
//     },
//     cash_gain: {
//       type: DataTypes.DECIMAL(10, 2),
//       defaultValue: 0
//     }

//   },
//   {
//     timestamps: true,
//     tableName: "dd_position",
//   }
// );

// module.exports = { position };
