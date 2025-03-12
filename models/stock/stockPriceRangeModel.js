const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
// Adjust the path as per your project structure

const dd_stock_price_range = sequelizeInstance.define(
    "dd_stock_price_range",
    {
        dd_stock_price_range_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
            allowNull: false,
        },
        ticker_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: "dd_ticker_lists",
                key: "ticker_id",
            },
        },
        price: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: true,
        },
        upperCircuitPrice: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: true,
        },
        lowerCircuitPrice: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: true,
        },
        ticker_name: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        ticker_exchange: {
            type: DataTypes.ENUM("NSE", "BSE", "NASDAQ", "NYSE"),
            allowNull: true,
            defaultValue: 0,
        },
        created_at: {
            type: DataTypes.DATE,
            allowNull: true,
        },
        updated_at: {
            type: DataTypes.DATE,
            allowNull: true,
        },
        deleted_stock: {
            type: DataTypes.BOOLEAN,
            defaultValue: 0,
        },
    },
    {
        tableName: "dd_stock_price_range",
        timestamps: false,
        charset: "utf8mb4",
        collate: "utf8mb4_0900_ai_ci",
    }
);

module.exports = { dd_stock_price_range };
