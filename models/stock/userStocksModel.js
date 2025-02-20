const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const dd_user_stock = sequelizeInstance.define('dd_user_stock', {
    us_id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    recent_run: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    isDeleteUserStock: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    us_ticker: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    us_ticker_security_code: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    us_ticker_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    trading_mode:{
        type: DataTypes.ENUM('SIMULATION-PAPER', 'REALTIME-PAPER', 'REAL'),
        allowNull: false
    },
    us_ticker_isin_no: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    us_ticker_exchange: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    us_number_of_ladder: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
    },
    us_number_of_watchlist: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
    },
    us_simulated_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
    },
    us_simulated_number_of_ladder: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
    },
    us_real_time_number_of_ladder: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
    },
    us_real_number_of_ladder: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
    },
    us_created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    },
    us_updated_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        onUpdate: DataTypes.NOW,
    },
}, {
    tableName: 'dd_user_stock',
    timestamps: false,  // Disable Sequelize's automatic timestamps
});

module.exports = { dd_user_stock };
