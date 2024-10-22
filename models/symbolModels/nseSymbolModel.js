
// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const dd_nse_symbol_list = sequelizeInstance.define(
//     "dd_nse_symbol_list", {
//     ticker_id: {
//         type: DataTypes.INTEGER,
//         allowNull: false,
//         primaryKey: true,
//         autoIncrement: true // Assuming ticker_id should auto-increment. If not, remove this line.
//     },
//     ticker_security_code: {
//         type: DataTypes.INTEGER,
//         allowNull: true
//     },
//     ticker_exchange: {
//         type: DataTypes.STRING(10),
//         allowNull: true,
//         defaultValue: 'NSE'
//     },
//     ticker_issuer_name: {
//         type: DataTypes.STRING(50),
//         allowNull: true
//     },
//     ticker: {
//         type: DataTypes.STRING(30),
//         allowNull: true
//     },
//     ticker_security_name: {
//         type: DataTypes.STRING(50),
//         allowNull: true
//     },
//     ticker_status: {
//         type: DataTypes.STRING(15),
//         allowNull: true,
//         defaultValue: 'Active'
//     },
//     ticker_group: {
//         type: DataTypes.STRING(5),
//         allowNull: true
//     },
//     ticker_face_value: {
//         type: DataTypes.INTEGER,
//         allowNull: true
//     },
//     ticker_isin_no: {
//         type: DataTypes.STRING(30),
//         allowNull: true
//     },
//     ticker_industry: {
//         type: DataTypes.STRING(50),
//         allowNull: true
//     },
//     ticker_instrument: {
//         type: DataTypes.STRING(20),
//         allowNull: true
//     },
//     ticker_sector_name: {
//         type: DataTypes.STRING(60),
//         allowNull: true
//     },
//     ticker_industry_new_name: {
//         type: DataTypes.STRING(60),
//         allowNull: true
//     },
//     ticker_igroup_name: {
//         type: DataTypes.STRING(60),
//         allowNull: true
//     },
//     ticker_isubgroup_name: {
//         type: DataTypes.STRING(60),
//         allowNull: true
//     }
// }, {
//     tableName: 'dd_nse_symbol_list',
//     timestamps: false
// },


// );

// module.exports = { dd_nse_symbol_list };
