const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");

const CustomerSupportFiles = sequelizeInstance.define(
    "customer_support_files",
    {
        id: {
            type: DataTypes.BIGINT.UNSIGNED,
            primaryKey: true,
            autoIncrement: true,
        },
        ticket_id: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        file_name: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        file_type: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        s3_key: {
            type: DataTypes.STRING,
            allowNull: false,
        },
    },
    {
        tableName: "customer_support_files",
        timestamps: true,
        underscored: true,
    }
);


module.exports = CustomerSupportFiles;
