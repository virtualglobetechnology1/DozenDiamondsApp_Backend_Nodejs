
const { Op, DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const { dd_registrations } = require("../user/registrationModel");

const dd_broker_customer_agents = sequelizeInstance.define('dd_broker_customer_agents',
    {
        broker_customer_agent_id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        customer_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'dd_registrations',
                key: 'reg_id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        broker_agent_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'dd_registrations',
                key: 'reg_id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        access_type: {
            type: DataTypes.ENUM("EDIT", "VIEW"),
            allowNull: false,
            defaultValue: "VIEW"
        }
    }, {
    tableName: 'dd_broker_customer_agents',
    timestamps: true,
    underscored: true,
});

dd_registrations.belongsToMany(dd_registrations, {
    through: dd_broker_customer_agents,
    foreignKey: 'broker_agent_id',
    otherKey: 'customer_id',
    as: 'customers',
});

dd_registrations.belongsToMany(dd_registrations, {
    through: dd_broker_customer_agents,
    foreignKey: 'customer_id',
    otherKey: 'broker_agent_id',
    as: 'brokers',
});

module.exports = { dd_broker_customer_agents };