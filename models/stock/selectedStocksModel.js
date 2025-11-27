const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const { dd_registrations } = require('../user/registrationModel');
const { dd_ticker_list } = require('../symbolModels/symbolModel');

const dd_selected_stocks = sequelizeInstance.define('dd_selected_stocks', {
    ss_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
    },
    ss_reg_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: dd_registrations,
            key: 'reg_id'
        }
    },
    ss_ticker_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    ss_security_code: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: dd_ticker_list,
            key: 'ticker_security_code'
        }
    },
    ss_ticker: {
        type: DataTypes.STRING(255),
        allowNull: true,
        references: {
            model: dd_ticker_list,
            key: 'ticker'
        }
    },
    ss_isin_no: {
        type: DataTypes.STRING(255),
        allowNull: true,
        references: {
            model: dd_ticker_list,
            key: 'ticker_isin_no'
        }
    },
    ss_simulated_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: '0.00'
    },
    trading_mode:{
        type: DataTypes.ENUM('SIMULATION-PAPER', 'REALTIME-PAPER', 'REAL'),
        allowNull: false
    },
    ss_created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelizeInstance.literal('CURRENT_TIMESTAMP')
    },
    ss_ltp_provided_by_broker: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    },
    ss_removed: {
        type: DataTypes.TINYINT,
        allowNull: false,
        defaultValue: 0
    },
    ss_exchange: {
        type: DataTypes.ENUM("NSE", "BSE", "NASDAQ", "NYSE"),
        allowNull: true,
        defaultValue: 0
    },
    isDeletedSelectedStocks: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    recent_run: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    sort_order:{
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    }
}, {
    tableName: 'dd_selected_stocks',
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
const dd_selected_stocks_auxiliary = sequelizeInstance.define('dd_selected_stocks_auxiliary', {
    ss_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
    },
    ss_reg_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: dd_registrations,
            key: 'reg_id'
        }
    },
    ss_ticker_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    ss_security_code: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: dd_ticker_list,
            key: 'ticker_security_code'
        }
    },
    ss_ticker: {
        type: DataTypes.STRING(255),
        allowNull: true,
        references: {
            model: dd_ticker_list,
            key: 'ticker'
        }
    },
    ss_isin_no: {
        type: DataTypes.STRING(255),
        allowNull: true,
        references: {
            model: dd_ticker_list,
            key: 'ticker_isin_no'
        }
    },
    ss_simulated_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: '0.00'
    },
    ss_created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelizeInstance.literal('CURRENT_TIMESTAMP')
    },
    ss_ltp_provided_by_broker: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    },
    ss_removed: {
        type: DataTypes.TINYINT,
        allowNull: false,
        defaultValue: 0
    },
    ss_exchange: {
        type: DataTypes.ENUM("NSE", "BSE", "NASDAQ", "NYSE"),
        allowNull: true,
        defaultValue: 0
    }
}, {
    tableName: 'dd_selected_stocks_auxiliary',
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

module.exports = { dd_selected_stocks, dd_selected_stocks_auxiliary };
