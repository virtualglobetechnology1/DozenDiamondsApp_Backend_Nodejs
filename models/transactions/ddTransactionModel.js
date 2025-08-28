const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const dd_transactions = sequelizeInstance.define('dd_transactions',
    {
        id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            autoIncrement: true,
            primaryKey: true,
        },
        user_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: "dd_registrations",
                key: "reg_id",
            },
        },
        ticker_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: "dd_new_ticker_list",
                key: "ticker_id",
            },
        },
        ladder_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            references: {
                model: "dd_ladders_implementation",
                key: "lad_id",
            },
        },
        order_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            references: {
                model: "dd_orders",
                key: "order_id",
            },
        },
        stock_bought: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        stock_own: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        price: {
            type: DataTypes.DECIMAL(30, 2),
            allowNull: false,
        },
        cash_gain: {
            type: DataTypes.DECIMAL(20, 2),
            allowNull: false,
        },
        cash_left: {
            type: DataTypes.DECIMAL(20, 2),
            allowNull: false,
        },
        brokerage_and_taxes: {
            type: DataTypes.DECIMAL(20, 2),
            allowNull: false,
        },
        createdAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
        },
        description: {
            type: DataTypes.STRING,
            allowNull: true,
            defaultValue: "Trades Executed",
        },
    }, {
    tableName: 'dd_transactions',
    timestamps: false
});

module.exports = { dd_transactions }