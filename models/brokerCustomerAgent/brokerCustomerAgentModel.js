
const { Op, DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const dd_broker_customer_agents = sequelizeInstance.define('dd_broker_customer_agents',
    {
        broker_customer_agent_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        broker_customer_agent_email_id: {
            type: DataTypes.STRING(50),
            allowNull: true,
        },
        broker_agent_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'dd_broker_agents',
                key: 'broker_agent_id',
            },
        },
    }, {
    tableName: 'dd_broker_customer_agents',
    timestamps: true,  
    underscored: true,
});
module.exports = { dd_broker_customer_agents };