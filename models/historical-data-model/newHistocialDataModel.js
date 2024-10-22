// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const dd_new_historical_data = sequelizeInstance.define(
//     "dd_new_historical_data",
//     {
//         ticker_id: {
//             type: DataTypes.INTEGER,
//             autoIncrement: true,
//             primaryKey: true,
//         },
//         Ticker: {
//             type: DataTypes.STRING,
//             allowNull: false,
//         },
//         Date: {
//             type: DataTypes.STRING,
//             allowNull: false,
//         },
//         Time: {
//             type: DataTypes.STRING,
//             allowNull: false,
//         },
//         Open: {
//             type: DataTypes.STRING,
//             allowNull: false,
//         },
//         High: {
//             type: DataTypes.STRING,
//             allowNull: false,
//         },
//         Low: {
//             type: DataTypes.STRING,
//             allowNull: false,
//         },
//         Close: {
//             type: DataTypes.STRING,
//             allowNull: false,
//         },
//         Volume: {
//             type: DataTypes.STRING,
//             allowNull: false,
//         },
//         OI: {
//             type: DataTypes.STRING,
//             allowNull: false,
//         },
//         t_exchange: {
//             type: DataTypes.STRING,
//             defaultValue: "NSE"
//         },
//     },
//     {
//         timestamps: false,
//         tableName: "dd_new_historical_data",
//     }
// );

// module.exports = { dd_new_historical_data };
