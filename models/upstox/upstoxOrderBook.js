const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const { dd_registrations } = require("../user/registrationModel");

const dd_upstox_order_book = sequelizeInstance.define('dd_upstox_order_book', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    exchange: {
        type: DataTypes.STRING
    },
    product: {
        type: DataTypes.STRING
    },
    price: {
        type: DataTypes.DECIMAL(10, 2)
    },
    quantity: {
        type: DataTypes.DECIMAL(10, 2)
    },
    status: {
        type: DataTypes.STRING
    },
    guid: {
        type: DataTypes.INTEGER
    },
    tag: {
        type: DataTypes.STRING
    },
    instrument_token: {
        type: DataTypes.STRING
    },
    placed_by: {
        type: DataTypes.STRING
    },
    tradingsymbol: {
        type: DataTypes.STRING
    },
    trading_symbol: {
        type: DataTypes.STRING
    },
    order_type: {
        type: DataTypes.STRING
    },
    validity: {
        type: DataTypes.STRING
    },
    trigger_price: {
        type: DataTypes.INTEGER
    },
    disclosed_quantity: {
        type: DataTypes.INTEGER
    },
    transaction_type: {
        type: DataTypes.STRING
    },
    average_price: {
        type: DataTypes.INTEGER
    },
    filled_quantity: {
        type: DataTypes.INTEGER
    },
    pending_quantity: {
        type: DataTypes.INTEGER
    },
    status_message: {
        type: DataTypes.STRING
    },
    status_message_raw: {
        type: DataTypes.STRING
    },
    exchange_order_id: {
        type: DataTypes.STRING
    },
    parent_order_id: {
        type: DataTypes.INTEGER
    },
    order_id: {
        type: DataTypes.STRING
    },
    variety: {
        type: DataTypes.STRING
    },
    order_timestamp: {
        type: DataTypes.STRING
    },
    exchange_timestamp: {
        type: DataTypes.INTEGER
    },
    is_amo: {
        type: DataTypes.STRING
    },
    order_request_id: {
        type: DataTypes.STRING
    },
    order_ref_id: {
        type: DataTypes.STRING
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
    },
}, {
    tableName: "dd_upstox_order_book",
    timestamps: false,
    underscored: true,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
})

dd_upstox_order_book.belongsTo(dd_registrations, { foreignKey: "reg_id" })

module.exports = { dd_upstox_order_book };