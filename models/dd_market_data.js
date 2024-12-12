const { sequelizeInstance } = require('../util/database');
const { Sequelize, DataTypes, Model, Op } = require('sequelize');

const dd_market_data = sequelizeInstance.define('dd_market_data', {
    id: {
        type: DataTypes.BIGINT,
        autoIncrement: true,
        primaryKey: true,
    },
    token: {
        type: DataTypes.STRING(50),
        allowNull: false,
    },
    exchange_type: {
        type: DataTypes.TINYINT,
        allowNull: false,
    },
    exchange_timestamp: {
        type: DataTypes.BIGINT,
        allowNull: false,
    },
    last_traded_price: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: false,
    },
    last_traded_quantity: {
        type: DataTypes.BIGINT,
        allowNull: false,
    },
    avg_traded_price: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: false,
    },
    vol_traded: {
        type: DataTypes.BIGINT,
        allowNull: false,
    },
    open_price_day: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: true,
    },
    high_price_day: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: true,
    },
    low_price_day: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: true,
    },
    close_price: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: true,
    },
    upper_circuit: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: true,
    },
    lower_circuit: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: true,
    },
    fiftytwo_week_high: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: true,
    },
    fiftytwo_week_low: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: true,
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    },
}, {
    tableName: 'dd_market_data',
    timestamps: false,
});

module.exports = { dd_market_data }
