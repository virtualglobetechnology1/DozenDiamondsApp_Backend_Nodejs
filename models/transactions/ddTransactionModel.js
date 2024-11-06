const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const dd_transactions = sequelizeInstance.define('dd_transactions',
    {
        transaction_id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
            allowNull: false
        },
        subscription_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: "dd_subscriptions",
                key: 'subscription_id'
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE'
        },
        razorpay_payment_id: {
            type: DataTypes.STRING,
            allowNull: true,
            comment: 'Razorpay payment ID'
        },
        amount: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: true,
            comment: 'Amount paid'
        },
        currency: {
            type: DataTypes.STRING(10),
            allowNull: false,
            defaultValue: 'INR',
            comment: 'Transaction currency'
        },
        status: {
            type: DataTypes.ENUM('captured', 'failed', 'pending'),
            defaultValue: 'pending',
            allowNull: false,
            comment: 'Transaction status'
        },
        payment_method: {
            type: DataTypes.STRING(50),
            allowNull: true,
            comment: 'e.g., card, netbanking'
        },
        created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        }
    }, {
    tableName: 'dd_transactions',
    timestamps: false
});

module.exports = { dd_transactions }