const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const dd_cron_logger = sequelizeInstance.define(
  "dd_cron_logger",
  {
    cron_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "dd_cron_logger",
    timestamps: false,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);


module.exports = { dd_cron_logger };
