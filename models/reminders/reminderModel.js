const { sequelizeInstance } = require('../../util/database')
const { DataTypes } = require('sequelize')

const Reminder = sequelizeInstance.define('dd_reminders', {
  reminder_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    primaryKey: true,
    autoIncrement: true
  },
  reminder_user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'dd_registrations',
      key: 'reg_id'
    },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  },
  message: {
    type: DataTypes.STRING(500),
    allowNull: false
  },
  scheduled_at: {
    type: DataTypes.DATE,
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('PENDING', 'ENQUEUED', 'SENT', 'FAILED', 'CANCELLED'),
    defaultValue: 'PENDING',
  },
  job_id: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  attempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  max_attempts: {
    type: DataTypes.INTEGER,
    defaultValue: 3
  },
  delivered_at: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  timestamps: true,
  tableName: 'dd_reminders',
  indexes: [
    {
      fields: ['reminder_user_id']
    }
  ]
})

module.exports = { Reminder }