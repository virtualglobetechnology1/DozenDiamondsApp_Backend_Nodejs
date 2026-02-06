const { DataTypes } = require('sequelize')
const { sequelizeInstance} = require('../../util/database')

const dd_internal_notifications = sequelizeInstance.define("dd_internal_notifications", {
    notification_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
    },
    title:{
        type: DataTypes.STRING(255),
        allowNull: false,
    },
    content:{
        type: DataTypes.TEXT,
        allowNull: false,
    },
    total_tokens:{
        type: DataTypes.INTEGER.UNSIGNED,
        defaultValue: 0    
    },
    success_count:{
        type: DataTypes.INTEGER.UNSIGNED,
        defaultValue: 0    
    },
    failure_count:{
        type: DataTypes.INTEGER.UNSIGNED,
        defaultValue: 0    
    },
    status: {
        type: DataTypes.ENUM("PENDING", "SENT", "FAILED"),
        defaultValue: "PENDING",
    },
},{
    tableName: "dd_internal_notifications",
    timestamps: true,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
})
 
module.exports = {
    dd_internal_notifications
}