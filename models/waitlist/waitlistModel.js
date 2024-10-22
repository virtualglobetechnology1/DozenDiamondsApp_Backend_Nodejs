const { sequelizeInstance } = require("../../util/database");
const { DataTypes } = require("sequelize");

const dd_web_user_waitlist = sequelizeInstance.define(
    "dd_web_user_waitlist",
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        name: {
            type: DataTypes.STRING(256),
            allowNull: false,
        },
        email: {
            type: DataTypes.STRING(100),
            allowNull: false,
            unique: true,
        },
        createdAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: sequelizeInstance.literal('CURRENT_TIMESTAMP')
        }
    },
    {
        tableName: "dd_web_user_waitlist",
        timestamps: false, // Set timestamps to false as we have createdAt field
    }
);

module.exports = { dd_web_user_waitlist };
