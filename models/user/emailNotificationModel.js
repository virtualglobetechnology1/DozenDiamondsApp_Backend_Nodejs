
const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");


const emailNotification = sequelizeInstance.define("dd_email_notification", {
    id:{
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    reg_id: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      recipient_email: {
        type: DataTypes.STRING(50),
        allowNull: false
      },
      subject: {
        type: DataTypes.TEXT,
        allowNull: false
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
     template_name :{
           type: DataTypes.STRING,
           allowNull: false
       }

}, {
    tableName: 'email_notification',
    timestamps: false
  });

  module.exports = emailNotification