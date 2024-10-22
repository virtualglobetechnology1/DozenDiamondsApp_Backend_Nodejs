const { sequelizeInstance } = require('../../util/database');
const { Sequelize, DataTypes, Model, Op } = require('sequelize');

const web_selected_notify_about_me = sequelizeInstance.define("dd_web_selected_notify_me", {

    web_selected_notify_me_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },

    web_user_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    web_notify_me_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    // web_user_id  :{
    //     type: DataTypes.STRING,
    //    allowNull:false
    // },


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
        tableName: "dd_web_selected_notify_me",

    })


module.exports = { web_selected_notify_about_me }

