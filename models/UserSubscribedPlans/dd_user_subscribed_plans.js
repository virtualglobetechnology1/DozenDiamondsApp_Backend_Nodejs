const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")

const dd_user_subscribed_plans = sequelizeInstance.define('dd_user_subscribed_plans', {
     user_subscribed_plan_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
      reg_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    plan_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    transaction_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    plan_expiry: {
      type: DataTypes.DATE,
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM("ACTIVE", "EXPIRED", "RENEWED", "CANCELLED"),
      allowNull: false,
      defaultValue: "ACTIVE"
    },
    offer_applied_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
    tableName: "dd_user_subscribed_plans",
    timestamps: true,  // Disable Sequelize’s automatic timestamp fields
    createdAt: "created_at",
    updatedAt: "updated_at",
  });

  module.exports = { dd_user_subscribed_plans };