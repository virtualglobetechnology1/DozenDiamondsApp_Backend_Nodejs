const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes } = require("sequelize");
const { dd_registrations } = require("../user/registrationModel");
const { dd_orders } = require("../order/orderModels");
const { dd_trades } = require('./tradeModels');
const { dd_positions } = require("../position/positionModels");
const { dd_ladders_implementation } = require('../ladder/ladderModels');

const dd_unsettled_order_trades = sequelizeInstance.define('dd_unsettled_order_trades', {
    unsot_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
    },
    unsot_order_type: {
        type: DataTypes.ENUM('BUY', 'SELL'),
        allowNull: false
    },
    unsot_order_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_orders',
            key: 'order_id'
        }
    },
    unsot_trade_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_trades',
            key: 'trade_id'
        }
    },
    unsot_ladder_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_ladders_implementation',
            key: 'lad_id'
        }
    },
    unsot_position_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_positions',
            key: 'postn_id'
        }
    },
    unsot_user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_registrations',
            key: 'reg_id'
        }
    },
    unsot_order_units: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true
    },
    unsot_trading_mode: {
        type: DataTypes.ENUM('SIMULATION', 'PRACTICEMARKET', 'REALMARKET'),
        allowNull: false
    },
    unsot_automated: {
        type: DataTypes.TINYINT(1),
        allowNull: true
    },
    unsot_trade_execution_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true
    },
    unsot_trade_total_unitss: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true
    },
    unsot_trade_order_units: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true
    },
    unsot_order_closed_units: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true
    },
    unsot_cash_gain: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true
    },
    unsot_realized_profit: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true
    },
    unsot_exchange: {
        type: DataTypes.ENUM('BSE', 'NSE'),
        allowNull: false
    }
}, {
    tableName: 'dd_unsettled_order_trades',
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci'
});

// Define associations
dd_unsettled_order_trades.belongsTo(dd_orders, { foreignKey: 'unsot_order_id' });
dd_unsettled_order_trades.belongsTo(dd_trades, { foreignKey: 'unsot_trade_id' });
dd_unsettled_order_trades.belongsTo(dd_ladders_implementation, { foreignKey: 'unsot_ladder_id' });
dd_unsettled_order_trades.belongsTo(dd_positions, { foreignKey: 'unsot_position_id' });
dd_unsettled_order_trades.belongsTo(dd_registrations, { foreignKey: 'unsot_user_id' });

module.exports = { dd_unsettled_order_trades };
