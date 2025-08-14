const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const { dd_registrations } = require("../user/registrationModel");

const dd_zerodha_order_book = sequelizeInstance.define('dd_zerodha_order_book', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    account_id: {
        type: DataTypes.STRING,
    },
    placed_by: {
        type: DataTypes.STRING,
    },
    order_id: {
        type: DataTypes.STRING,
    },
    exchange_order_id: {
        type: DataTypes.STRING,
    },
    parent_order_id: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    status: {
        type: DataTypes.STRING,
    },
    status_message: {
        type: DataTypes.TEXT,
        allowNull: true,
    },
    status_message_raw: {
        type: DataTypes.TEXT,
        allowNull: true,
    },
    order_timestamp: {
        type: DataTypes.DATE,
    },
    exchange_update_timestamp: {
        type: DataTypes.STRING, 
    },
    exchange_timestamp: {
        type: DataTypes.DATE,
    },
    variety: {
        type: DataTypes.STRING,
    },
    modified: {
        type: DataTypes.BOOLEAN,
    },
    exchange: {
        type: DataTypes.STRING,
    },
    tradingsymbol: {
        type: DataTypes.STRING,
    },
    instrument_token: {
        type: DataTypes.BIGINT,
    },
    order_type: {
        type: DataTypes.STRING,
    },
    transaction_type: {
        type: DataTypes.STRING,
    },
    validity: {
        type: DataTypes.STRING,
    },
    validity_ttl: {
        type: DataTypes.INTEGER,
    },
    product: {
        type: DataTypes.STRING,
    },
    quantity: {
        type: DataTypes.INTEGER,
    },
    disclosed_quantity: {
        type: DataTypes.INTEGER,
    },
    price: {
        type: DataTypes.DECIMAL(20, 5),
    },
    trigger_price: {
        type: DataTypes.DECIMAL(20, 5),
    },
    average_price: {
        type: DataTypes.DECIMAL(20, 5),
    },
    filled_quantity: {
        type: DataTypes.INTEGER,
    },
    pending_quantity: {
        type: DataTypes.INTEGER,
    },
    cancelled_quantity: {
        type: DataTypes.INTEGER,
    },
    market_protection: {
        type: DataTypes.INTEGER,
    },
    meta: {
        type: DataTypes.JSON,
    },
    tag: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    guid: {
        type: DataTypes.STRING,
    },
    order_creator: {
        type: DataTypes.ENUM('USER', 'KOSH'),
    },
    reg_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: "dd_registrations",
            key: "reg_id",
        },
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    },
    updated_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    }
}, {
    tableName: "dd_zerodha_order_book",
    timestamps: false,
    underscored: true,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
});

dd_zerodha_order_book.belongsTo(dd_registrations, {
    foreignKey: "reg_id"});
    
module.exports = dd_zerodha_order_book;