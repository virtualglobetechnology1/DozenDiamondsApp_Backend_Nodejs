const { PhoneNumber } = require("google-libphonenumber");
const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");

const web_notify_about_me = sequelizeInstance.define(
    "dd_web_selected_notify_me",
    {
        web_selected_notify_me_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },

        web_notify_me_id: {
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
        tableName: "dd_web_notify_about_me",
    }
);


const web_personal = sequelizeInstance.define(
    "dd_web_Personnel",
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        Name: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        Role: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        Department: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        Manager: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        CompanyEmail: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        PhoneNumber: {
            type: DataTypes.STRING,
            allowNull: false,
        },
    //    CreatedAt: {
    //         type: 'TIMESTAMP',
    //         defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
    //         allowNull: false
    //       }
    } ,{
        timestamps: false,
        tableName: "dd_web_Personnel",
    }
)
module.exports = { web_notify_about_me,web_personal };
