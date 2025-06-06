
const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const { dd_registrations } = require("../user/registrationModel");

const dd_angel_one_daily_order_book = sequelizeInstance.define('dd_angel_one_daily_order_book',
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },
        variety: {
            type: DataTypes.STRING,
            allowNull: true
        },
        ordertype: {
            type: DataTypes.STRING,
            allowNull: true
        },
        producttype: {
            type: DataTypes.STRING,
            allowNull: true
        },
        duration: {
            type: DataTypes.STRING,
            allowNull: true
        },
        price: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        triggerprice: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        quantity: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        disclosedquantity: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        squareoff: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        stoploss: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        trailingstoploss: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        tradingsymbol: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        transactiontype: {
            type: DataTypes.STRING(10),
            allowNull: true
        },
        exchange: {
            type: DataTypes.STRING(10),
            allowNull: true
        },
        symboltoken: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        ordertag: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        instrumenttype: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        strikeprice: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        optiontype: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        expirydate: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        lotsize: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        cancelsize: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        averageprice: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        filledshares: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        unfilledshares: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        orderid: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        text: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        status: {
            type: DataTypes.STRING(20),
            allowNull: true
        },
        orderstatus: {
            type: DataTypes.STRING(20),
            allowNull: true
        },
        updatetime: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        exchtime: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        exchorderupdatetime: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        fillid: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        filltime: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        parentorderid: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        uniqueorderid: {
            type: DataTypes.TEXT,
            unique: true,
            allowNull: true
        },
        exchangeorderid: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        order_json_data: {
            type: DataTypes.JSON,
            allowNull: true
        },
        order_creator: {
            type: DataTypes.ENUM(
                "USER",
                "KOSH",
            ),
            allowNull: true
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
            allowNull: DataTypes.NOW,
        },
    },
    {
        tableName: 'dd_angel_one_daily_order_book',
        timestamps: true,
        underscored: true,
        charset: "utf8mb4",
        collate: "utf8mb4_0900_ai_ci",
    }
);

dd_angel_one_daily_order_book.belongsTo(dd_registrations, { foreignKey: "reg_id" });

module.exports = { dd_angel_one_daily_order_book };