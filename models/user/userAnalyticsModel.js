const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
const { dd_user_configurations } = require("./configurationModel"); // Import your Sequelize instance

const dd_platform_analytics = sequelizeInstance.define(
  "dd_platform_analytics",
  {
    platform_analytics_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    active_watchlist_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      onUpdate: DataTypes.NOW, // Automatically update timestamp on record modification
    },
  },
  {
    tableName: "dd_platform_analytics", // Name of the table in your database
    timestamps: false, // Disable Sequelize's automatic timestamp fields
  }
);

module.exports = dd_platform_analytics;
