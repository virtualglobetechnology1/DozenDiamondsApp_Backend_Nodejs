const { DataTypes } = require('sequelize');
const { dd_registrations } = require('../../util/associations');
const { sequelizeInstance } = require('../../util/database');

const userSubscription = sequelizeInstance.define('user_subscription', {
  user_subscription_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    primaryKey: true,
    autoIncrement: true,
  },
  reg_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: dd_registrations,
      key: "reg_id"
    },
    comment: 'Foreign key referencing the user registration ID',
  },
  razorpay_plan_id: {
    type: DataTypes.STRING(191),
    allowNull: true,
  },
  transaction_id: {
    type: DataTypes.STRING(191),
    allowNull: false,
    unique: true,
    comment: 'Unique transaction identifier from Razorpay',
  },
  plan_name: {
    type: DataTypes.STRING(191),
    allowNull: true,
  },
  plan_days: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  starts_at: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  offer_applied_id: {
    type: DataTypes.INTEGER,
  },
  plan_expiry: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('ACTIVE', 'EXPIRED', 'RENEWED', 'CANCELLED'),
    defaultValue: 'ACTIVE',
    allowNull: false,
  }
}, {
  timestamps: true,
  paranoid: true,
  tableName: 'user_subscription',
  underscored: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  deletedAt: 'deleted_at'
})

module.exports = { userSubscription };