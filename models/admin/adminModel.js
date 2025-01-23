const { Op, DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const dd_admin = sequelizeInstance.define('dd_admin', {
    admin_id: {
        type: DataTypes.STRING(255),
        allowNull: false,
        primaryKey: true,
    },
    admin_user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'dd_registrations',
            key: 'reg_id',
        },
    },
}, {
    tableName: 'dd_admin',
    timestamps: false,
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
});

module.exports = { dd_admin };