const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")

const dd_orders_trades = sequelizeInstance.define('dd_orders_trades', {
    ot_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
    },
    // recent_run:{
    //     type: DataTypes.INTEGER,
    //     defaultValue: 0
    // },
    isDeletedOrderTrades:{
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    ot_order_type: {
        type: DataTypes.ENUM('BUY', 'SELL'),
        allowNull: false,
    },
    ot_order_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_orders',
            key: 'order_id',
        },
    },
    ot_trade_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_trades',
            key: 'trade_id',
        },
    },
    ot_ladder_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    ot_position_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_positions',
            key: 'postn_id',
        },
    },
    ot_user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_registrations',
            key: 'reg_id',
        },
    },
    ot_order_units: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    ot_trading_mode: {
        type: DataTypes.ENUM('SIMULATION-PAPER', 'REALTIME-PAPER', 'REAL'),
        allowNull: false,
    },
    ot_automated: {
        type: DataTypes.TINYINT,
        allowNull: true,
    },
    ot_trade_execution_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true,
    },
    ot_trade_units: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    ot_trade_order_units: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    ot_order_closed_units: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    ot_cash_gain: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true,
    },
    ot_realized_profit: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true,
    },
    ot_trade_buy_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true,
    },
    ot_exchange: {
        type: DataTypes.ENUM('BSE', 'NSE'),
        allowNull: false,
    },
    ot_order_status: {
        type: DataTypes.ENUM('OPEN', 'CLOSED', 'CANCELED'),
        allowNull: false,
        defaultValue: 'OPEN',
    },
    createdAt: {
        type: DataTypes.DATE,
        allowNull: DataTypes.NOW
    },
    updatedAt: {
        type: DataTypes.DATE,
        allowNull: DataTypes.NOW
    },
}, {
    tableName: 'dd_orders_trades',
    timestamps: true, // if you are not using createdAt and updatedAt columns
});
const dd_orders_trades_auxiliary = sequelizeInstance.define('dd_orders_trades_auxiliary', {
    ot_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
    },
    ot_order_type: {
        type: DataTypes.ENUM('BUY', 'SELL'),
        allowNull: false,
    },
    ot_order_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_orders',
            key: 'order_id',
        },
    },
    ot_trade_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_trades',
            key: 'trade_id',
        },
    },
    ot_ladder_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    ot_position_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_positions',
            key: 'postn_id',
        },
    },
    ot_user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'dd_registrations',
            key: 'reg_id',
        },
    },
    ot_order_units: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    ot_trading_mode: {
        type: DataTypes.ENUM('SIMULATION-PAPER', 'REALTIME-PAPER', 'REAL'),
        allowNull: false,
    },
    ot_automated: {
        type: DataTypes.TINYINT,
        allowNull: true,
    },
    ot_trade_execution_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true,
    },
    ot_trade_units: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    ot_trade_order_units: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    ot_order_closed_units: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    ot_cash_gain: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true,
    },
    ot_realized_profit: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true,
    },
    ot_trade_buy_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: true,
    },
    ot_exchange: {
        type: DataTypes.ENUM('BSE', 'NSE'),
        allowNull: false,
    },
    ot_order_status: {
        type: DataTypes.ENUM('OPEN', 'CLOSED', 'CANCELED'),
        allowNull: false,
        defaultValue: 'OPEN',
    },
    createdAt: {
        type: DataTypes.DATE,
        allowNull: DataTypes.NOW
    },
    updatedAt: {
        type: DataTypes.DATE,
        allowNull: DataTypes.NOW
    },
}, {
    tableName: 'dd_orders_trades_auxiliary',
    timestamps: true, // if you are not using createdAt and updatedAt columns
});

module.exports = { dd_orders_trades, dd_orders_trades_auxiliary };
