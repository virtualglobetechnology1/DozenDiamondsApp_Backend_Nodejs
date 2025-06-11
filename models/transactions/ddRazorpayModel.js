
const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const dd_razorpay_transactions = sequelizeInstance.define('dd_razorpay_transactions', {
    razorpay_transaction_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
        comment: 'Unique identifier for each transaction',
    },
    plan_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        comment: 'Foreign key referencing the subscription plan associated with the transaction',
    },
    reg_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        comment: 'Foreign key referencing the user registration ID associated with the transaction',
    },
    razorpay_order_id: {
        type: DataTypes.STRING(255),
        allowNull: false,
        comment: 'ID of the order created in Razorpay',
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        comment: 'Transaction amount in rupees (stored with two decimal places)',
    },
    currency: {
        type: DataTypes.STRING(10),
        defaultValue: 'INR',
        comment: 'Currency for the transaction (default is INR)',
    },
    receipt_id: {
        type: DataTypes.STRING(255),
        comment: 'Unique receipt ID generated for tracking',
    },
    status: {
        type: DataTypes.ENUM('created', 'paid', 'failed', 'cancelled'),
        defaultValue: 'created',
        comment: 'Status of the transaction',
    },
    payment_id: {
        type: DataTypes.STRING(255),
        comment: 'Razorpay payment ID after successful payment',
    },
    payment_method: {
        type: DataTypes.STRING(50),
        comment: 'Payment method (e.g., card, netbanking, UPI)',
    },
    payment_capture: {
        type: DataTypes.TINYINT(1),
        defaultValue: 1,
        comment: 'Indicates if payment capture is enabled (1 = true, 0 = false)',
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        comment: 'Timestamp for when the transaction is created',
    },
    updated_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        onUpdate: DataTypes.NOW,
        comment: 'Timestamp for the latest update',
    },
    error_code: {
        type: DataTypes.STRING(50),
        comment: 'Error code if the transaction fails',
    },
    error_description: {
        type: DataTypes.TEXT,
        comment: 'Error description if the transaction fails',
    },
    error_source: {
        type: DataTypes.STRING(100),
        comment: 'Source of the error if provided by Razorpay',
    },
    error_step: {
        type: DataTypes.STRING(100),
        comment: 'Step where the error occurred if provided by Razorpay',
    },
    error_reason: {
        type: DataTypes.STRING(255),
        comment: 'Reason for the error if provided by Razorpay',
    }
}, {
    tableName: 'dd_razorpay_transactions',
    timestamps: false, // Disables Sequelize's automatic timestamp handling
});

module.exports = { dd_razorpay_transactions };