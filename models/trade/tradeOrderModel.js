// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes } = require("sequelize");
// const { dd_unsettled_order_trades } = require("../unsettledOrderTrade/unsettledOrderTradeModels");
// const { dd_trades } = require('./tradeModels');
// const { dd_orders } = require("../order/orderModels");
// const { dd_positions } = require("../position/positionModels");
// const { dd_ladders_implementation } = require('../ladder/ladderModels');
// const { dd_registrations } = require("../user/registrationModel");

// const dd_trades_and_orders = sequelizeInstance.define('dd_trades_and_orders', {
//     id: {
//         type: DataTypes.INTEGER,
//         allowNull: false,
//         autoIncrement: true,
//         primaryKey: true
//     },
//     settled_order_trade_id: {
//         type: DataTypes.INTEGER,
//         allowNull: true,
//         references: {
//             model: 'dd_unsettled_order_trades',
//             key: 'unsot_id'
//         }
//     },
//     unsettled_order_trade_id: {
//         type: DataTypes.INTEGER,
//         allowNull: true,
//         references: {
//             model: 'dd_unsettled_order_trades',
//             key: 'unsot_id'
//         }
//     },
//     order_type: {
//         type: DataTypes.ENUM('BUY', 'SELL'),
//         allowNull: false
//     },
//     order_id: {
//         type: DataTypes.INTEGER,
//         allowNull: true,
//         references: {
//             model: 'dd_orders',
//             key: 'order_id'
//         }
//     },
//     trade_id: {
//         type: DataTypes.INTEGER,
//         allowNull: true,
//         references: {
//             model: 'dd_trades',
//             key: 'trade_id'
//         }
//     },
//     user_id: {
//         type: DataTypes.INTEGER,
//         allowNull: true,
//         references: {
//             model: 'dd_registrations',
//             key: 'reg_id'
//         }
//     },
//     trading_mode: {
//         type: DataTypes.ENUM('SIMULATION-PAPER', 'REALTIME-PAPER', 'REAL'),
//         allowNull: false
//     },
//     automated: {
//         type: DataTypes.TINYINT(1),
//         allowNull: true
//     },
//     position_id: {
//         type: DataTypes.INTEGER,
//         allowNull: true,
//         references: {
//             model: 'dd_positions',
//             key: 'postn_id'
//         }
//     },
//     trade_execution_price: {
//         type: DataTypes.DECIMAL(13, 2),
//         allowNull: true
//     },
//     ladder_id: {
//         type: DataTypes.INTEGER,
//         allowNull: true,
//         references: {
//             model: 'dd_ladders_implementation',
//             key: 'lad_id'
//         }
//     },
//     order_units: {
//         type: DataTypes.INTEGER,
//         allowNull: true
//     },
//     trade_total_unitss: {
//         type: DataTypes.INTEGER,
//         allowNull: true
//     },
//     trade_order_units: {
//         type: DataTypes.INTEGER,
//         allowNull: true
//     },
//     order_closed_units: {
//         type: DataTypes.INTEGER,
//         allowNull: true
//     },
//     cash_gain: {
//         type: DataTypes.DECIMAL(13, 2),
//         allowNull: true
//     },
//     date_of_trade: {
//         type: DataTypes.TIMESTAMP,
//         allowNull: true,
//         defaultValue: Sequelize.NOW
//     }
// }, {
//     tableName: 'dd_trades_and_orders',
//     charset: 'utf8mb4',
//     collate: 'utf8mb4_0900_ai_ci'
// });

// dd_trades_and_orders.belongsTo(dd_unsettled_order_trades, { foreignKey: 'settled_order_trade_id' });
// dd_trades_and_orders.belongsTo(dd_unsettled_order_trades, { foreignKey: 'unsettled_order_trade_id' });
// dd_trades_and_orders.belongsTo(dd_orders, { foreignKey: 'order_id' });
// dd_trades_and_orders.belongsTo(dd_trades, { foreignKey: 'trade_id' });
// dd_trades_and_orders.belongsTo(dd_registrations, { foreignKey: 'user_id' });
// dd_trades_and_orders.belongsTo(dd_positions, { foreignKey: 'position_id' });
// dd_trades_and_orders.belongsTo(dd_ladders_implementation, { foreignKey: 'ladder_id' });

// module.exports = { dd_trades_and_orders };
