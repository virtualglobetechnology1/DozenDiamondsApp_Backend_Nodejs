const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const angel_one_raw_trade_book = sequelizeInstance.define(
  'angel_one_raw_trade_book',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    exchange: {
      type: DataTypes.STRING(10),
      allowNull: false,
    },
    producttype: {
      type: DataTypes.STRING(50),
    },
    tradingsymbol: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    instrumenttype: {
      type: DataTypes.STRING(50),
    },
    symbolgroup: {
      type: DataTypes.STRING(10),
    },
    strikeprice: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: -1,
    },
    optiontype: {
      type: DataTypes.STRING(10),
    },
    expirydate: {
      type: DataTypes.STRING(20),
    },
    marketlot: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
    },
    precision: {
      type: DataTypes.INTEGER,
      defaultValue: 2,
    },
    multiplier: {
      type: DataTypes.INTEGER,
      defaultValue: -1,
    },
    tradevalue: {
      type: DataTypes.DECIMAL(15, 2),
    },
    transactiontype: {
      type: DataTypes.STRING(10),
      allowNull: false,
    },
    fillprice: {
      type: DataTypes.DECIMAL(10, 2),
    },
    fillsize: {
      type: DataTypes.INTEGER,
    },
    orderid: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    fillid: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    filltime: {
      type: DataTypes.STRING(20),
    },
    createdAt: {
      allowNull: false,
      type: DataTypes.DATE,
    },
    updatedAt: {
      allowNull: false,
      type: DataTypes.DATE,
    },
    reg_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    timezone: {
      type: DataTypes.STRING(50),
      allowNull: false, // or false if you want to enforce
      defaultValue: "UTC", // optional
      comment: 'Timezone of the trade',
    },
  },
  {
    tableName: 'angel_one_raw_trade_book',
    timestamps: true,
    underscored: false,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci"
  }
);

// Optional: if linking with registrations
const { dd_registrations } = require("../user/registrationModel");
angel_one_raw_trade_book.belongsTo(dd_registrations, { foreignKey: "reg_id" });

module.exports = { angel_one_raw_trade_book };
