const { sequelizeInstance } = require('../../util/database');
const { Sequelize, DataTypes, Model, Op } = require('sequelize');

const web_blacklisted_token = sequelizeInstance.define("dd_web_blacklisted_token", {

    web_blt_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    web_blt: {
        type: DataTypes.STRING,
        allowNull: false
    },
},
    {
        timestamps: true,
        tableName: "dd_web_blacklisted_token",

    })


module.exports = { web_blacklisted_token }

