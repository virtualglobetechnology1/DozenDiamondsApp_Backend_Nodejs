// const { sequelizeInstance } = require('../../util/database');
// const { Sequelize, DataTypes, Model, Op } = require('sequelize');

// const dd_ticker_list = sequelizeInstance.define('dd_ticker_list', {
//     ticker_id: {
//         type: DataTypes.INTEGER,
//         primaryKey: true,
//         autoIncrement: true
//     },
//     ticker_security_code: {
//         type: DataTypes.INTEGER,
//     },
//     ticker_exchange: {
//         type: DataTypes.STRING(10),
//     },
//     ticker_issuer_name: {
//         type: DataTypes.STRING(50),
//     },
//     ticker: {
//         type: DataTypes.STRING(30),
//     },
//     ticker_security_name: {
//         type: DataTypes.STRING(50),
//     },
//     ticker_status: {
//         type: DataTypes.STRING(15),
//     },
//     ticker_group: {
//         type: DataTypes.STRING(5),
//     },
//     ticker_face_value: {
//         type: DataTypes.INTEGER,
//     },
//     ticker_isin_no: {
//         type: DataTypes.STRING(30),
//     },
//     ticker_industry: {
//         type: DataTypes.STRING(50),
//     },
//     ticker_instrument: {
//         type: DataTypes.STRING(20),
//     },
//     ticker_sector_name: {
//         type: DataTypes.STRING(60),
//     },
//     ticker_industry_new_name: {
//         type: DataTypes.STRING(60),
//     },
//     ticker_igroup_name: {
//         type: DataTypes.STRING(60),
//     },
//     ticker_isubgroup_name: {
//         type: DataTypes.STRING(60),
//     },
//     ltp_angle_one_present: {
//         type: DataTypes.BOOLEAN(),
//         default: true
//     },
// }, {
//     tableName: 'dd_ticker_list',
//     timestamps: false
// }
// );

// module.exports = { dd_ticker_list };