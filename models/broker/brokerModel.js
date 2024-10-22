
const { Op, DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const dd_broker_tokens = sequelizeInstance.define('dd_broker_tokens', {
    broker_id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    broker_name: {
        type: DataTypes.STRING(255)
    },
    access_token: {
        type: DataTypes.STRING(255)
    },
    refresh_token: {
        type: DataTypes.STRING(255)
    },
    jwt_token: {
        type: DataTypes.STRING(255)
    },
    expiry_time: {
        type: DataTypes.DATE
    },
    token_type: {
        type: DataTypes.STRING(50)
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    timestamps: false, // Disable Sequelize's automatic timestamp fields
    indexes: [
        {
            fields: ['expiry_time']
        }
    ]
});

module.exports = { dd_broker_tokens };