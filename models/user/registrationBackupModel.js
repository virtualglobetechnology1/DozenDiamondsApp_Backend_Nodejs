const { DataTypes } = require('sequelize');
const sequelize = require('../config/database'); // Adjust the path to your database configuration

const dd_registrations_backups = sequelize.define('dd_registrations_backups', {
    reg_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
    },
    reg_username: {
        type: DataTypes.STRING(255),
    },
    reg_email: {
        type: DataTypes.STRING(255),
    },
    reg_password: {
        type: DataTypes.STRING(256),
    },
    reg_mobile: {
        type: DataTypes.STRING(15),
    },
    reg_mpin: {
        type: DataTypes.STRING(10),
    },
    reg_status: {
        type: DataTypes.STRING(100),
    },
    reg_multiple_ladder_support: {
        type: DataTypes.TINYINT,
        defaultValue: 0,
    },
    reg_trading_status: {
        type: DataTypes.TINYINT,
        defaultValue: 0,
    },
    reg_datetime: {
        type: DataTypes.TIMESTAMP,
    },
    reg_pass_reset_token: {
        type: DataTypes.TEXT,
    },
    reg_pass_reset_token_exp: {
        type: DataTypes.DATE,
    },
    reg_otp: {
        type: DataTypes.TEXT,
    },
    reg_email_verify: {
        type: DataTypes.TINYINT,
        defaultValue: 0,
    },
    reg_user_city: {
        type: DataTypes.STRING(255),
    },
    created_from: {
        type: DataTypes.ENUM('WEB', 'MOBILE'),
        defaultValue: 'MOBILE',
    },
    web_token: {
        type: DataTypes.STRING(255),
    },
    email_verify_count: {
        type: DataTypes.INTEGER,
    },
    createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
    },
    updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
    },
}, {
    tableName: 'dd_registrations_backups',
    timestamps: false,
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
});

module.exports = { dd_registrations_backups };
