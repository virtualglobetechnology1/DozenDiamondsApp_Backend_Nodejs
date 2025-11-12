const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");

// Define the model
const dd_stock_recommended_parameter = sequelizeInstance.define(
  "dd_stock_recommended_parameter",
  {
    dd_srp_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    ticker: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    target_price_multipler: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    steps_size: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    ratio_M_avg_exc_std_norm_exc: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    norm_exC: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    m_avg_exc_std: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    compounded_exc: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    per_exc_std: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    per_exc_median: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    number_of_trade: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    years: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    target__minyear: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    steps_minyear: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    min_years: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    norm_exC_minyear: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    number_of_trade_minyear: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    initial_price: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    extra_cash_per_year: {
      type: DataTypes.STRING(45),
      allowNull: true,
    },
  },
  {
    tableName: "dd_stock_recommended_parameter_copy_copy", // Optional: Define the table name explicitly
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
    timestamps: false, // Disable Sequelize's default timestamps (createdAt, updatedAt)
  }
);

module.exports = { dd_stock_recommended_parameter };
