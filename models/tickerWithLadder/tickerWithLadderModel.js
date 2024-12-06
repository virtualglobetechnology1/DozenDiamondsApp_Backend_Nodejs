const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")

const dd_ticker_with_ladder = sequelizeInstance.define('dd_ticker_with_ladder', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    ladder_ticker_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true,
    },
    ladder_ticker_name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    },
    is_ticker_in_watchlist: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: 0
    },
    is_ticker_selected: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: 0
    },
    price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
    },
    ladder_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
            min: 0,
        },
    },
    watchlist_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
            min: 0,
        },
    },
    selected_ticker_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
            min: 0,
        },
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
}, {
    tableName: 'dd_ticker_with_ladder',
    timestamps: false,
});

module.exports = { dd_ticker_with_ladder };
