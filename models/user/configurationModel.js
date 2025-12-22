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
    isQuestionSolvedInRealTrade: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
    broker_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    webinar_otp_verified :{
        type: DataTypes.TINYINT,
        allowNull: false,
        defaultValue: 0
    },
    user_subscription_verified :{
        type: DataTypes.ENUM('INACTIVE', 'ACTIVE', 'EXPIRED'),
        defaultValue: "INACTIVE"
    },
    subscription_date :{
        type: DataTypes.DATE,
        allowNull: true
    },
    is_real_trading_enable:{
        type: DataTypes.TINYINT,
        allowNull: false,
        defaultValue: 1
    },
    sub_broker_referened:{
        type: DataTypes.STRING(10), // length 10 to hold acronyms comfortably
      allowNull: true,
    }
}, {
    tableName: 'dd_user_configurations',
    timestamps: true,
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
});

const dd_login_audit = sequelizeInstance.define('dd_login_audit', {
    login_audit_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
    },
    type: {
        type: DataTypes.STRING(25),
    },
    email: {
        type: DataTypes.STRING(255),
        allowNull: false
    },
    timestamp: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
      }
    }, {
    tableName: 'dd_login_audit',
    timestamps: false,  
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
   
})

module.exports = { dd_user_configurations,dd_login_audit };
