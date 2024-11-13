const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const dd_subscriptions = sequelizeInstance.define('dd_subscriptions', {
    subscription_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    reg_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'dd_registrations', // Refers to the 'users' table
            key: 'reg_id',
        },
    },
    razorpay_subscription_id: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,  // Ensures no duplicates
    },
    razorpay_plan_id: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive', 'cancelled'),
        defaultValue: 'active',
    },
    payment_issue_flag: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
    },
    last_payment_failed_at: {
        type: DataTypes.DATE,
        allowNull: true,
    },
    next_billing_at: {
        type: DataTypes.DATE,
        allowNull: true,
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    },
}, {
    tableName: 'dd_subscriptions',  // Specifies the table name
    timestamps: false,           // Disable Sequelize's automatic timestamp fields
});

module.exports = { dd_subscriptions }