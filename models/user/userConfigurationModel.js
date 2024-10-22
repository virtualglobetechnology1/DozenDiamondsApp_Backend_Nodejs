// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model, Op } = require("sequelize");



// const dd_user_configurations = sequelizeInstance.define("dd_user_configurations", {
//     user_configuration_id: {
//         type: DataTypes.INTEGER,
//         primaryKey: true,
//         autoIncrement: true,
//     },
//     reg_id: {
//         type: DataTypes.INTEGER,
//         allowNull: false
//     },
//     trading_mode: {
//         type: DataTypes.ENUM("RealMarket", "PracticeMarket", "simulation"),
//         defaultValue: "simulation"
//     }
// },
//     {
//         tableName: "dd_user_configurations",
//         timestamps: true,
//     })

// module.exports = { dd_user_configurations }