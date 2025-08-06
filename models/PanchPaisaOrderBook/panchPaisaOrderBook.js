const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const { dd_registrations } = require("../user/registrationModel");

const dd_panch_paisa_order_book = sequelizeInstance.define('dd_panch_paisa_daily_order_book', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        ahprocess : {
            type: DataTypes.STRING,
        },
        afterhours: {
            type: DataTypes.STRING,
        },
        atmarket: {
            type: DataTypes.STRING,
        },
        averageprice: {
            type: DataTypes.DECIMAL(20, 5),
        },
        brokerorderid: {
            type: DataTypes.BIGINT,
        },
        brokerordertime: {
            type: DataTypes.DATE,
        },
        buysell: {
            type: DataTypes.STRING,
        },
        delvintra: {
            type: DataTypes.STRING,
        },
        disclosedqty: {
            type: DataTypes.INTEGER,
        },
        exch: {
            type: DataTypes.STRING,
        },
        exchorderid: {
            type: DataTypes.TEXT,
        },
        exchordertime: {
            type: DataTypes.DATE,
        },
        exchtype: {
            type: DataTypes.STRING,
        },
        marketlot: {
            type: DataTypes.INTEGER,
        },
        mtfflag: {
            type: DataTypes.STRING,
        },
        oldorderqty: {
            type: DataTypes.INTEGER,
        },
        orderrequestercode: {
            type: DataTypes.STRING,
        },
        orderstatus: {
            type: DataTypes.STRING,
        },
        ordervalidupto: {
            type: DataTypes.STRING,
        },
        ordervalidity: {
            type: DataTypes.INTEGER,
        },
        parentbrokerorderid: {
            type: DataTypes.BIGINT,
        },
        pendingqty: {
            type: DataTypes.INTEGER,
        },
        qty: {
            type: DataTypes.INTEGER,
        },
        rate: {
            type: DataTypes.DECIMAL(20, 5),
        },
        reason: {
            type: DataTypes.TEXT,
        },
        remoteorderid: {
            type: DataTypes.TEXT,
        },
        requesttype: {
            type: DataTypes.STRING,
        },
        sltriggerrate: {
            type: DataTypes.DECIMAL(20, 5),
        },
        sltriggered: {
            type: DataTypes.STRING,
        },
        smoprofitrate: {
            type: DataTypes.DECIMAL(20, 5),
        },
        smosllimitrate: {
            type: DataTypes.DECIMAL(20, 5),
        },
        smosltriggerrate: {
            type: DataTypes.DECIMAL(20, 5),
        },
        smotrailingsl: {
            type: DataTypes.DECIMAL(20, 5),
        },
        scripcode: {
            type: DataTypes.INTEGER,
        },
        scripname: {
            type: DataTypes.STRING,
        },
        terminalid: {
            type: DataTypes.INTEGER,
        },
        tradedqty: {
            type: DataTypes.INTEGER,
        },
        withsl: {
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
        },
    }, {
    tableName: "dd_panch_paisa_daily_order_book",
    timestamps: false,
    underscored: true,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
}
);

dd_panch_paisa_order_book.belongsTo(dd_registrations , {foreignKey:"reg_id"});

module.exports = { dd_panch_paisa_order_book };