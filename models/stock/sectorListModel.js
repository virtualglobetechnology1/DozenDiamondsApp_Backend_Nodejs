const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")
const dd_sector_list = sequelizeInstance.define('dd_sector_list', {
    sec_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true
    },
    sec_name: {
        type: DataTypes.STRING(60),
        allowNull: false
    }
}, {
    tableName: 'dd_sector_list',
    timestamps: false,
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci'
});

module.exports = { dd_sector_list };
