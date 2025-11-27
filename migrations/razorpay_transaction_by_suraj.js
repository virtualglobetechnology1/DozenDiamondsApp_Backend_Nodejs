'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('razorpay_transaction', {
      razorpay_transaction_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
        comment: 'Unique identifier for each transaction',
      },
      reg_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'dd_registrations', // name of the table being referenced
          key: 'reg_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'Foreign key referencing the user registration ID associated with the transaction',
      },
      razorpay_plan_id: {
        type: Sequelize.STRING(191),
        allowNull: true,
        comment: 'Razorpay plan identifier (e.g. plan_RQ9x3iyITUe977)',
      },
      idempotency_key: {
        type: Sequelize.STRING(191),
        unique: true,
        allowNull: true,
        comment: 'Idempotency key to prevent duplicate transactions',
      },
      plan_snapshot_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
        comment: 'Immutable snapshot of plan name at purchase',
      },
      plan_snapshot_days: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        comment: 'Immutable snapshot of plan duration in days at purchase',
      },
      razorpay_order_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
        unique: true,
        comment: 'ID of the order created in Razorpay',
      },
      amount: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        comment: 'Transaction amount in rupees (stored with two decimal places)',
      },
      currency: {
        type: Sequelize.STRING(10),
        defaultValue: 'INR',
        comment: 'Currency for the transaction (default is INR)',
      },
      receipt_id: {
        type: Sequelize.STRING(255),
        comment: 'Unique receipt ID generated for tracking',
      },
      status: {
        type: Sequelize.ENUM('created', 'paid', 'failed', 'cancelled'),
        defaultValue: 'created',
        comment: 'Status of the transaction',
      },
      payment_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
        unique: true,
        comment: 'Razorpay payment ID after successful payment',
      },
      payment_method: {
        type: Sequelize.STRING(50),
        comment: 'Payment method (e.g., card, netbanking, UPI)',
      },
      payment_capture: {
        type: Sequelize.TINYINT,
        allowNull: false,
        defaultValue: 1,
        comment: 'Indicates if payment capture is enabled (1 = true, 0 = false)',
      },
      error_code: {
        type: Sequelize.STRING(50),
        comment: 'Error code if the transaction fails',
      },
      error_description: {
        type: Sequelize.TEXT,
        comment: 'Error description if the transaction fails',
      },
      error_source: {
        type: Sequelize.STRING(100),
        comment: 'Source of the error if provided by Razorpay',
      },
      error_step: {
        type: Sequelize.STRING(100),
        comment: 'Step where the error occurred if provided by Razorpay',
      },
      error_reason: {
        type: Sequelize.STRING(255),
        comment: 'Reason for the error if provided by Razorpay',
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
      deletedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('razorpay_transaction');
  },
};
