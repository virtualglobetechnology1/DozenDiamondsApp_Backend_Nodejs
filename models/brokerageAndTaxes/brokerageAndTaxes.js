const { sequelizeInstance } = require("../../util/database");
const { DataTypes } = require("sequelize");

const dd_brokerage_and_taxes = sequelizeInstance.define(
    "dd_brokerage_and_taxes",
    {
        id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            autoIncrement: true,
            primaryKey: true,
        },
        reg_id: {
            type: DataTypes.INTEGER, //request
            allowNull: false,
            references: {
                model: "dd_registrations",
                key: "reg_id",
            },
        },
        brokerage_charges: {
            type: DataTypes.DECIMAL(13, 2),
            allowNull: true,
            defaultValue: 0.0,
        },
        tax_and_other_charges: {
            type: DataTypes.DECIMAL(13, 2),
            allowNull: true,
            defaultValue: 0.0,
        },
        cumulative_charges: {
            type: DataTypes.DECIMAL(13, 2),
            allowNull: true,
            defaultValue: 0.0,
        },
        orderId: {
            type: DataTypes.INTEGER,
            allowNull: true,
            defaultValue: null,
        },
        createdAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
        },
    },
    {
        tableName: "dd_brokerage_and_taxes",
        timestamps: false,
        charset: "utf8mb4",
        collate: "utf8mb4_0900_ai_ci",
    }
);

module.exports = { dd_brokerage_and_taxes };
