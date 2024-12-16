const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
// Adjust the path as per your project structure

const dd_stock = sequelizeInstance.define(
  "dd_stock",
  {
    dd_stock_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    ticker_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_ticker_lists", // Replace with the name of the referenced table
        key: "ticker_id", // Replace with the name of the referenced column
      },
    },
    ticker_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    ticker_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    number_of_ladder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    number_of_watchlist: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: "dd_stock",
    timestamps: false, // Disable Sequelize's automatic `createdAt` and `updatedAt` columns
  }
);

module.exports = { dd_stock };
