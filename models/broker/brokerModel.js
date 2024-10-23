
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
const dd_brokers = sequelizeInstance.define('dd_brokers', {
    broker_id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    broker_assigned_user_name: {
        type: DataTypes.STRING(100),
        allowNull: false,
    },
    broker_assigned_email: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: {
            isEmail: true,
        },
    },
    broker_reg_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    broker_name: {
        type: DataTypes.STRING(100),
        allowNull: false,
    },
    broker_code: {
        type: DataTypes.STRING(100),
        allowNull: false,
    },
    broker_client_id: {
        type: DataTypes.STRING(255),
        allowNull: false,
    },
    broker_client_secret: {
        type: DataTypes.STRING(255),
        allowNull: false,
    },
    broker_redirect_uri: {
        type: DataTypes.STRING(255),
        allowNull: false,
        validate: {
            isUrl: true,  // Validates URL format
        },
    },
    broker_access_token: {
        type: DataTypes.STRING(255),
        allowNull: false,
    },
    broker_extended_token: {
        type: DataTypes.STRING(255),
        allowNull: true,
    },
    broker_assigned_user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    },
    updated_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    },
}, {
    tableName: 'dd_brokers',
    timestamps: true,  // Automatically handles created_at and updated_at
    underscored: true, // Converts camelCase to snake_case (e.g., createdAt -> created_at)
});
module.exports = { dd_broker_tokens, dd_brokers };