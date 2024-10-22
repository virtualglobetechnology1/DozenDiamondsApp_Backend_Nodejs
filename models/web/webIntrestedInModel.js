const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");
const web_interested_in = sequelizeInstance.define(
    "dd_web_selected_interested_in",
    {
        interestedin_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        web_interested_in_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        web_user_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },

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
        tableName: "dd_web_selected_interested_in",
    }
);
module.exports = { web_interested_in };
