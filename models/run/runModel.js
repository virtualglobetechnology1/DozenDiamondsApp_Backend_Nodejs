const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");

const dd_run = sequelizeInstance.define(
  "dd_run",
  {
    run_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER,
    },
    Deleted: {
      type: DataTypes.STRING(3), // Change to VARCHAR(3) for 'yes' or 'no'
      allowNull: false,
      defaultValue: "no", // Default value as 'no'
      validate: {
        isIn: [["yes", "no"]], // Ensures that only 'yes' or 'no' can be entered
      },
    },
    TradingMode: {
      type: DataTypes.ENUM("SIMULATION-PAPER", "REALTIME-PAPER", "REAL"),
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      allowNull: false,
    },
  },
  {
    tableName: "dd_run",
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
    timestamps: false, // We manually handle timestamps
  }
);

module.exports = { dd_run };
