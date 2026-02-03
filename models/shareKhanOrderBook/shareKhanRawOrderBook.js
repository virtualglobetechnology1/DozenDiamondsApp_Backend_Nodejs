const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const sharekhan_raw_orderbook = sequelizeInstance.define(
  "sharekhan_raw_orderbook",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    customerId: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    scripCode: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    tradingSymbol: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    exchange: {
      type: DataTypes.STRING(10), // NSE / BSE / MCX
      allowNull: false,
    },

    transactionType: {
      type: DataTypes.STRING(10), // BUY / SELL
      allowNull: false,
    },

    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    disclosedQty: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },

    price: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },

    triggerPrice: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },

    rmsCode: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "ANY",
    },

    afterHour: {
      type: DataTypes.STRING(1), // Y / N
      allowNull: false,
      defaultValue: "N",
    },

    orderType: {
      type: DataTypes.STRING(20), // LIMIT / MARKET / SL / SL-M
      allowNull: false,
    },

    channelUser: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    validity: {
      type: DataTypes.STRING(20), // DAY / IOC
      allowNull: false,
    },

    requestType: {
      type: DataTypes.STRING(20), // NEW / MODIFY / CANCEL
      allowNull: false,
    },

    productType: {
      type: DataTypes.STRING(20), // CNC / MIS / NRML
      allowNull: false,
    },

    instrumentType: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: "",
    },

    strikePrice: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: -1,
    },

    optionType: {
      type: DataTypes.STRING(5), // CE / PE / XX
      allowNull: false,
      defaultValue: "XX",
    },

    expiry: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: "",
    },

    remarks: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    remoteOrderId: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Order ID returned by Sharekhan",
    },

    rawRequest: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: "Raw request payload sent to Sharekhan",
    },

    rawResponse: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: "Full raw response from Sharekhan API",
    },

    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

    timezone: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: "UTC",
    },
  },
  {
    tableName: "sharekhan_raw_orderbook",
    timestamps: true,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci",
  }
);

module.exports = { sharekhan_raw_orderbook };
