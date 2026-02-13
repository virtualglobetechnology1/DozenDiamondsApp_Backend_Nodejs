const { sequelizeInstance } = require("../../util/database");
const { DataTypes } = require("sequelize");

const dd_kosh_broker_transactions = sequelizeInstance.define(
    "dd_kosh_broker_transactions",
    {
        id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            autoIncrement: true,
            primaryKey: true,
        },
        reg_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: {
                model: "dd_registrations",
                key: "reg_id",
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
        },
        amount: {
            type: DataTypes.DECIMAL, //name change account_cash_deposit
            allowNull: false,
        },
        transaction_type: {
            type: DataTypes.ENUM("DEPOSIT", "WITHDRAW"),
            allowNull: false,
        },
        createdAt: {
            allowNull: false,
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW,
        },
        updatedAt: {
            allowNull: false,
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW,
        },
    },
    {
        tableName: "dd_kosh_broker_transactions",
        timestamps: true,
        createdAt: "createdAt",
        updatedAt: "updatedAt",
        charset: "utf8mb4",
        collate: "utf8mb4_0900_ai_ci",
    }
);

module.exports = { dd_kosh_broker_transactions };
