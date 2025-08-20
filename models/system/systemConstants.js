const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");

const system_constants = sequelizeInstance.define("system_constants", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
    },
    key: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    },
    value: {
        type: DataTypes.JSON, // allows storing JSON objects
        allowNull: false,
    },
}, {
    tableName: 'system_constants',
    timestamps: true, // createdAt & updatedAt
});

module.exports = { system_constants };
