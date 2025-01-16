const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")// Assume sequelize is initialized in your project

const dd_ladders_definition = sequelizeInstance.define('dd_ladders_definition', {
    lad_definition_id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    lad_definition_user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'dd_registrations',
            key: 'reg_id',
        },
    },
    lad_definition_ticker_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'dd_ticker_lists',
            key: 'ticker_id',
        },
    },
    lad_definition_cash_allocation: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
    },
    lad_definition_minimum_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
    },
    lad_definition_extra_cash_per_day: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
        defaultValue: 0.00,
    },
    lad_definition_extra_cash_per_month: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
        defaultValue: 0.00,
    },
    lad_definition_initial_buy_quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    lad_definition_default_buy_sell_quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    lad_definition_target_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
    },
    lad_definition_num_of_steps_above: {
        type: DataTypes.DOUBLE,
        allowNull: false,
    },
    lad_definition_initial_buy_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
    },
    lad_definition_deleted: {
        type: DataTypes.TINYINT,
        allowNull: false,
        defaultValue: 0,
    },
    createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
    },
    updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
    },
    recent_run:{
        type: DataTypes.INTEGER,
        defaultValue: 0
      },
      isDeleteLadDef:{
        type: DataTypes.BOOLEAN,
        defaultValue: false
      }
}, {
    tableName: 'dd_ladders_definition',
    timestamps: true, // This will automatically manage createdAt and updatedAt
});
const dd_ladders_definition_auxiliary = sequelizeInstance.define('dd_ladders_definition_auxiliary', {
    lad_definition_id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    lad_definition_user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'dd_registrations',
            key: 'reg_id',
        },
    },
    lad_definition_ticker_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'dd_ticker_lists',
            key: 'ticker_id',
        },
    },
    lad_definition_cash_allocation: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
    },
    lad_definition_minimum_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
    },
    lad_definition_extra_cash_per_day: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
        defaultValue: 0.00,
    },
    lad_definition_extra_cash_per_month: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
        defaultValue: 0.00,
    },
    lad_definition_initial_buy_quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    lad_definition_default_buy_sell_quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    lad_definition_target_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
    },
    lad_definition_num_of_steps_above: {
        type: DataTypes.DOUBLE,
        allowNull: false,
    },
    lad_definition_initial_buy_price: {
        type: DataTypes.DECIMAL(13, 2),
        allowNull: false,
    },
    lad_definition_deleted: {
        type: DataTypes.TINYINT,
        allowNull: false,
        defaultValue: 0,
    },
    createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
    },
    updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
    }
}, {
    tableName: 'dd_ladders_definition_auxiliary',
    timestamps: true, // This will automatically manage createdAt and updatedAt
});

module.exports = { dd_ladders_definition, dd_ladders_definition_auxiliary };
