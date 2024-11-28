const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const { dd_registrations } = require('./registrationModel');

const dd_user_configurations = sequelizeInstance.define('dd_user_configurations', {
    user_configuration_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
    },
    reg_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: dd_registrations,
            key: 'reg_id',
        },
    },
    trading_mode: {
        type: DataTypes.ENUM('SIMULATION-PAPER', 'REALTIME-PAPER', 'REAL'),
        defaultValue: "SIMULATION-PAPER"
    },
    broker_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    }
}, {
    tableName: 'dd_user_configurations',
    timestamps: true,
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
});

module.exports = { dd_user_configurations };
