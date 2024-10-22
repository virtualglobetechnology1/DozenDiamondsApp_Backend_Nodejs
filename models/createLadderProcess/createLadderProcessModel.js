const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
const { } = require("../../controllers/ladder/ladderReusableFunctions");

const create_ladder_process = sequelizeInstance.define(
    "dd_create_ladder_process",
    {
        clp_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        clp_user_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        clp_ticker_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        clp_target_price: {
            type: DataTypes.DECIMAL(14, 2),
            // defaultValue:  2x of current_price
            allowNull: true,
        },
        clp_minimum_price: {
            type: DataTypes.DECIMAL(14, 2),
            defaultValue: 0,
            allowNull: false,
        },
        clp_initial_purchase_price: {
            type: DataTypes.DECIMAL(14, 2),
            // defaultValue: current_price
            allowNull: false,
        },
        clp_initial_buy_quantity: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
            allowNull: false,
        },
        clp_default_buy_sell_quantity: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
            allowNull: false,
        },

        clp_step_size: {
            type: DataTypes.DECIMAL(14, 2),
            defaultValue: 0,
            allowNull: false,
        },
        clp_create_ladder_opted: {
            type: DataTypes.BOOLEAN,
            defaultValue: true,
            allowNull: false,
        },

        is_ladder_created: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            allowNull: false,
        },
        clp_cash_allocated: {
            type: DataTypes.DECIMAL(14, 2),
            //defaultValue: evenly distributed
            allowNull: false,
        },
        lad_id: {
            type: DataTypes.INTEGER,
            defaultValue: null,
        },
        exchange_type: {
            type: DataTypes.STRING,
            defaultValue: 'BSE',
        },
    },
    {
        timestamps: true,
        tableName: "dd_create_ladder_process",
    }
);

module.exports = { create_ladder_process };
