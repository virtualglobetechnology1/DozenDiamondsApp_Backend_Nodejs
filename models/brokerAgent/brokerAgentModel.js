
const { Op, DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const dd_broker_agents = sequelizeInstance.define('dd_broker_agents',
    {
        broker_agent_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        broker_agent_email_id: {
            type: DataTypes.STRING(50),
            allowNull: true,
        },
    }, {
    tableName: 'dd_broker_agents',
    timestamps: true,  
    underscored: true, 
});
module.exports = {  dd_broker_agents };