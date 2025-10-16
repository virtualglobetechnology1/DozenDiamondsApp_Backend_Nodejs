'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('user_subscription', {
      user_subscription_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        comment: 'Primary key for user subscription table'
      },
      reg_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'dd_registrations', // referenced table name
          key: 'reg_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'Foreign key referencing dd_registrations'
      },
      razorpay_plan_id: {
        type: Sequelize.STRING(191),
        allowNull: true,
        comment: 'Razorpay plan identifier'
      },
      transaction_id: {
        type: Sequelize.STRING(191),
        allowNull: false,
        unique: true,
        comment: 'Unique transaction identifier from Razorpay'
      },
      plan_name: {
        type: Sequelize.STRING(191),
        allowNull: true,
        comment: 'Display name of the subscribed plan'
      },
      plan_days: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'Duration of the plan in days'
      },
      starts_at: {
        type: Sequelize.DATE,
        allowNull: false,
        comment: 'Subscription start date'
      },
      offer_applied_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'ID of offer applied, if any'
      },
      plan_expiry: {
        type: Sequelize.DATE,
        allowNull: false,
        comment: 'Subscription expiry date'
      },
      status: {
        type: Sequelize.ENUM('ACTIVE', 'EXPIRED', 'RENEWED', 'CANCELLED'),
        allowNull: false,
        defaultValue: 'ACTIVE',
        comment: 'Current subscription status'
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP')
      },
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('user_subscription');
  }
};
