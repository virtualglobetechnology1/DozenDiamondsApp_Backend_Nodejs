const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");

const dd_user_activity = sequelizeInstance.define(
    "dd_user_activity",
    {
        act_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        recent_run: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
        },
        isDeleteUserActivity:{
            type: DataTypes.BOOLEAN,
            defaultValue: false
        },
        act_message_title: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        act_message_subtitle: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        act_type: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        act_user_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        act_lad_id: {
            type: DataTypes.INTEGER,
            defaultValue: null,
        },
        act_title_color: {
            type: DataTypes.STRING,
            defaultValue: "#4CAF50",
        },
        act_level: {
            type: DataTypes.INTEGER,
            defaultValue: 1,
        },
        activity_trading_mode:{
            type: DataTypes.ENUM('SIMULATION-PAPER', 'REALTIME-PAPER', 'REAL'),
            allowNull: false
        },
            act_timestamp: {
            type: 'TIMESTAMP',
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            allowNull: false
          },
            createdAt: {
            type: 'TIMESTAMP',
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            allowNull: false
          },
          updatedAt: {
            type: 'TIMESTAMP',
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            allowNull: false
          }
    },
    {
        timestamps: true,
        tableName: "dd_user_activity",
    }
);
const dd_user_activity_auxiliary = sequelizeInstance.define(
    "dd_user_activity_auxiliary",
    {
        act_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        act_message_title: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        act_message_subtitle: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        act_type: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        act_user_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        act_lad_id: {
            type: DataTypes.INTEGER,
            defaultValue: null,
        },
        //     act_timestamp: {
        //     type: 'TIMESTAMP',
        //     defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        //     allowNull: false
        //   },
        //     createdAt: {
        //     type: 'TIMESTAMP',
        //     defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        //     allowNull: false
        //   },
        //   updatedAt: {
        //     type: 'TIMESTAMP',
        //     defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        //     allowNull: false
        //   }
    },
    {
        timestamps: true,
        tableName: "dd_user_activity_auxiliary",
    }
);

module.exports = { dd_user_activity, dd_user_activity_auxiliary };

//Gajbhiye
