const { dd_registrations } = require("../../util/associations");
const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const razorpayTransaction = sequelizeInstance.define('razorpay_transaction', {
  razorpay_transaction_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    autoIncrement: true,
    primaryKey: true,
    allowNull: false,
    comment: 'Unique identifier for each transaction',
  },
  reg_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: dd_registrations,
      key: "reg_id"
    },
    comment: 'Foreign key referencing the user registration ID associated with the transaction',
  },
  razorpay_plan_id: {
    type: DataTypes.STRING(191),
    allowNull: true,
    comment: "Razorpay plan identifier (e.g. plan_RQ9x3iyITUe977)",
  },
  idempotency_key: {
    type: DataTypes.STRING(191),
    unique: true,
    allowNull: true,
    comment: "Idempotency key to prevent duplicate transactions",
  },
  plan_snapshot_name: {
    type: DataTypes.STRING(255),
    allowNull: true,
    comment: "Immutable snapshot of plan name at purchase",
  },
  plan_snapshot_days: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
    comment: "Immutable snapshot of plan duration in days at purchase",
  },
  razorpay_order_id: {
    type: DataTypes.STRING(255),
    allowNull: true,
    unique: true,
    comment: 'ID of the order created in Razorpay',
  },
  amount: {
    type: DataTypes.INTEGER.UNSIGNED,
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
    allowNull: true,
    unique: true,
    comment: 'Razorpay payment ID after successful payment',
  },
  payment_method: {
    type: DataTypes.STRING(50),
    comment: 'Payment method (e.g., card, netbanking, UPI)',
  },
  payment_capture: {
    type: DataTypes.TINYINT,
    allowNull: false,
    defaultValue: 1,
    comment: 'Indicates if payment capture is enabled (1 = true, 0 = false)',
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
  tableName: 'razorpay_transaction',
  timestamps: true, // Sequelize's automatic timestamp handling
  paranoid: true
});

module.exports = { razorpayTransaction };