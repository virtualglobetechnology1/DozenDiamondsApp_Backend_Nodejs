const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const angel_one_raw_orderbook = sequelizeInstance.define(
  'angel_one_raw_orderbook',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    algoID: {
      type: DataTypes.STRING,
      allowNull: true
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
      type: DataTypes.FLOAT,
      allowNull: true
    },
    triggerprice: {
      type: DataTypes.FLOAT,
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
      type: DataTypes.FLOAT,
      allowNull: true
    },
    stoploss: {
      type: DataTypes.FLOAT,
      allowNull: true
    },
    trailingstoploss: {
      type: DataTypes.FLOAT,
      allowNull: true
    },
    tradingsymbol: {
      type: DataTypes.STRING,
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
      type: DataTypes.STRING,
      allowNull: true
    },
    ordertag: {
      type: DataTypes.STRING,
      allowNull: true
    },
    instrumenttype: {
      type: DataTypes.STRING,
      allowNull: true
    },
    strikeprice: {
      type: DataTypes.FLOAT,
      allowNull: true
    },
    optiontype: {
      type: DataTypes.STRING,
      allowNull: true
    },
    expirydate: {
      type: DataTypes.STRING,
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
      type: DataTypes.FLOAT,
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
      type: DataTypes.STRING,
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
      type: DataTypes.STRING,
      allowNull: true
    },
    exchtime: {
      type: DataTypes.STRING,
      allowNull: true
    },
    exchorderupdatetime: {
      type: DataTypes.STRING,
      allowNull: true
    },
    fillid: {
      type: DataTypes.STRING,
      allowNull: true
    },
    filltime: {
      type: DataTypes.STRING,
      allowNull: true
    },
    parentorderid: {
      type: DataTypes.STRING,
      allowNull: true
    },
    uniqueorderid: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: true
    },
    exchangeorderid: {
      type: DataTypes.STRING,
      allowNull: true
    },
    order_json_data: {
      type: DataTypes.JSON,
      allowNull: true
    },
    // Optional: if you want to track creator type
    order_creator: {
      type: DataTypes.ENUM("USER", "KOSH"),
      allowNull: true
    },
    // Optional foreign key if you want to link to registrations
    reg_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
  },
  {
    tableName: 'angel_one_raw_orderbook',
    timestamps: true,
    underscored: false,
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci"
  }
);

// Optional: if linking with registrations
const { dd_registrations } = require("../user/registrationModel");
angel_one_raw_orderbook.belongsTo(dd_registrations, { foreignKey: "reg_id" });

module.exports = { angel_one_raw_orderbook };
