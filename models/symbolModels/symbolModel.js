const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
// const { dd_registrations } = require('../../models/user/registrationModel');

const dd_ticker_list = sequelizeInstance.define('dd_ticker_list', {
    ticker_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true
    },
    ticker_security_code: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    ticker_exchange: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'BSE',
    },
    ticker_issuer_name: {
        type: DataTypes.STRING(50),
        allowNull: false,
    },
    ticker: {
        type: DataTypes.STRING(30),
        allowNull: false,
    },
    ticker_security_name: {
        type: DataTypes.STRING(50),
        allowNull: false,
    },
    ticker_status: {
        type: DataTypes.STRING(15),
        allowNull: false,
    },
    ticker_group: {
        type: DataTypes.STRING(5),
        allowNull: false,
    },
    ticker_face_value: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
    },
    ticker_isin_no: {
        type: DataTypes.STRING(30),
        allowNull: false,
    },
    ticker_industry: {
        type: DataTypes.STRING(50),
        allowNull: false,
    },
    ticker_instrument: {
        type: DataTypes.STRING(20),
        allowNull: false,
    },
    ticker_sector_name: {
        type: DataTypes.STRING(60),
        allowNull: false,
    },
    ticker_industry_new_name: {
        type: DataTypes.STRING(60),
        allowNull: false,
    },
    ticker_igroup_name: {
        type: DataTypes.STRING(60),
        allowNull: false,
    },
    ticker_country: {
        type: DataTypes.STRING(60),
        allowNull: false,
    },
    ticker_isubgroup_name: {
        type: DataTypes.STRING(60),
        allowNull: false,
    },
    ltp_angle_one_present: {
        type: DataTypes.TINYINT,
        allowNull: true,
        defaultValue: 1,
    },
    ticker_last_seen: {
        type: DataTypes.DATE,
        allowNull: true,
    },
    ticker_status_changed_at: {
        type: DataTypes.DATE,
        allowNull: true,
    }
}, {
    tableName: 'dd_new_ticker_list',
    // tableName: 'dd_ticker_lists',
    timestamps: false,
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
    indexes: [
        {
            name: 'idx_ticker_security_code',
            fields: ['ticker_security_code']
        },
        {
            name: 'idx_ticker',
            fields: ['ticker']
        },
        {
            name: 'idx_ticker_isin_no',
            fields: ['ticker_isin_no']
        }
    ]
});

module.exports = { dd_ticker_list };
