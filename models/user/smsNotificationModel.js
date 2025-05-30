const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");


const dd_sms_notification = sequelizeInstance.define("dd_sms_notification", {
    sms_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      reg_id: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      reg_mobile: {
        type: DataTypes.STRING(15),
        allowNull: false
      },
      message_template: {
        type: DataTypes.TEXT,
        allowNull: false
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      sms_guid: {
        type: DataTypes.STRING(255),
        allowNull: false
      }
    }, {
      tableName: 'sms_notifications',
      timestamps: false
    });

module.exports = { dd_sms_notification }