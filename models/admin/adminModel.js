const { Op, DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const dd_web_admin_login = sequelizeInstance.define('dd_web_admin_login', {
    admin_id: {
        type: DataTypes.STRING(255),
        allowNull: false,
        primaryKey: true,
    },
    admin_username: {
        type: DataTypes.STRING(255),
        allowNull: false,
    },
    admin_password: {
        type: DataTypes.STRING(255),
        allowNull: false,
    },
    admin_role: {
        type: DataTypes.ENUM('admin', 'superadmin'),
        allowNull: false,
    },
    admin_status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active',
    },
}, {
    tableName: 'dd_web_admin_login',
    timestamps: false,
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
});

module.exports = { dd_web_admin_login };