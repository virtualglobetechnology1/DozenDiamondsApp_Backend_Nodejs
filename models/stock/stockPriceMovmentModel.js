// const { sequelizeInstance } = require("../../util/database");
// const { DataTypes } = require("sequelize");
// const stock_price_movement = sequelizeInstance.define('dd_stock_price_movement', {
//     id: {
//         type: DataTypes.INTEGER,
//         autoIncrement: true,
//         primaryKey: true,
//         allowNull: false
//     },
//     security_code: {
//         type: DataTypes.INTEGER,
//         allowNull: false
//     },
//     security_id: {
//         type: DataTypes.STRING(245),
//         allowNull: false
//     },
//     timestamp: {
//         type: DataTypes.STRING(245),
//         allowNull: false
//     },
//     price: {
//         type: DataTypes.DECIMAL(10, 2),
//         allowNull: false
//     },
//     change: {
//         type: DataTypes.DECIMAL(10, 2),
//         allowNull: false
//     },
//     avg_traded_price: {
//         type: DataTypes.DECIMAL(10, 2),
//         allowNull: false
//     },
//     vol: {
//         type: DataTypes.DECIMAL(10, 2),
//         allowNull: false
//     },
//     open: {
//         type: DataTypes.DECIMAL(10, 2),
//         allowNull: false
//     },
//     close: {
//         type: DataTypes.DECIMAL(10, 2),
//         allowNull: false
//     },
//     high: {
//         type: DataTypes.DECIMAL(10, 2),
//         allowNull: false
//     },
//     low: {
//         type: DataTypes.DECIMAL(10, 2),
//         allowNull: false
//     }
// }, {
//     tableName: 'dd_stock_price_movement',
//     timestamps: true
// });

// module.exports = { stock_price_movement };