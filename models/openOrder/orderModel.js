

// const { sequelizeInstance } = require("../../util/database");

// const { Sequelize, DataTypes } = require("sequelize");

// const dd_orders = sequelizeInstance.define(
//     "dd_orders",
//     {
//         order_id: {
//             type: Sequelize.INTEGER,
//             autoIncrement: true,
//             primaryKey: true
//         },
//         user_id: {
//             type: Sequelize.INTEGER,
//             allowNull: false
//         },
//         lad_id: {
//             type: Sequelize.INTEGER,
//             allowNull: false
//         },
//         trade_id: {
//             type: Sequelize.INTEGER,
//             allowNull: true
//         },
//         order_type: {
//             type: Sequelize.ENUM('buy', 'sell'),
//             allowNull: false
//         },
//         order_units: {
//             type: Sequelize.INTEGER,
//             allowNull: false
//         },
//         stock_name: {
//             type: Sequelize.STRING(100),
//             allowNull: false
//         },
//         ladder_name: {
//             type: Sequelize.STRING(50),
//             allowNull: false
//         },
//         entry_price: {
//             type: Sequelize.DECIMAL(10, 2),
//             allowNull: false
//         },
//         cash_gain: {
//             type: Sequelize.DECIMAL(10, 2),
//             allowNull: false
//         },
//         remaining_cash: {
//             type: Sequelize.DECIMAL(10, 2),
//             allowNull: false
//         },
//         ticket_num: {
//             type: Sequelize.STRING(20),
//             allowNull: false
//         },
//         default_qty: {
//             type: Sequelize.INTEGER,
//             allowNull: false
//         },
//         is_replicated: {
//             type: Sequelize.TINYINT,
//             defaultValue: 0
//         },
//         is_deleted: {
//             type: Sequelize.TINYINT,
//             defaultValue: 0
//         },
//         security_code: {
//             type: Sequelize.INTEGER,
//             allowNull: false
//         },
//         status: {
//             type: Sequelize.ENUM('open', 'closed', 'pending', 'cancel'),
//             defaultValue: 'open'
//         },
//         exchange_type: {
//             type: Sequelize.ENUM('BSE', 'NSE'),
//             allowNull: false
//         },
//         trading_mode: {
//             type: Sequelize.ENUM('simulation', 'PracticeMarket', 'live'),
//             defaultValue: 'simulation'
//         },
//         order_close_price: {
//             type: Sequelize.DECIMAL(10, 2)
//         },
//         order_close_units: {
//             type: Sequelize.INTEGER
//         },
//     }, {
//     timestamps: true,
//     tableName: "dd_orders",
// })


// module.exports = { dd_orders }