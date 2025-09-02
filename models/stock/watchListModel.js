const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const { dd_registrations } = require('../user/registrationModel');
const { dd_ticker_list } = require('../symbolModels/symbolModel');

const dd_watchlist = sequelizeInstance.define('dd_watchlist', {
    wl_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
    },
    wl_reg_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: dd_registrations,
            key: 'reg_id'
        }
    },
    recent_run: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    isDeleteWatchList: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    wl_ticker_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    trading_mode: {
        type: DataTypes.ENUM('SIMULATION-PAPER', 'REALTIME-PAPER', 'REAL'),
        allowNull: false
    },
    wl_security_code: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: dd_ticker_list,
            key: 'ticker_security_code'
        }
    },
    wl_ticker: {
        type: DataTypes.STRING(255),
        allowNull: true,
        references: {
            model: dd_ticker_list,
            key: 'ticker'
        }
    },
    wl_isin_no: {
        type: DataTypes.STRING(255),
        allowNull: true,
        references: {
            model: dd_ticker_list,
            key: 'ticker_isin_no'
        }
    },
    wl_simulated_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: '0.00'
    },
    wl_created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelizeInstance.literal('CURRENT_TIMESTAMP')
    },
    wl_ltp_provided_by_broker: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    },
    wl_removed: {
        type: DataTypes.TINYINT,
        allowNull: false,
        defaultValue: 0
    },
    wl_exchange: {
        type: DataTypes.ENUM("NSE", "BSE", "NASDAQ", "NYSE"),
        allowNull: true,
        defaultValue: 0
    },
    wl_previous_close: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    }
}, {
    tableName: 'dd_watchlist',
    timestamps: false,
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
    indexes: [
        {
            name: 'fk_ss_reg_id',
            fields: ['ss_reg_id']
        },
        {
            name: 'fk_ss_security_code',
            fields: ['ss_security_code']
        },
        // {
        //     name: 'fk_ss_isin_no',
        //     fields: ['ss_isin_no']
        // },
        {
            name: 'fk_ss_ticker',
            fields: ['ss_ticker']
        }
    ]
});

module.exports = { dd_watchlist };