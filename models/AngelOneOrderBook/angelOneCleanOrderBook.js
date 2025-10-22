// your Sequelize instance
const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const angel_one_clean_orderbook = sequelizeInstance.define('angel_one_clean_orderbook', {
  orderid: {
    type: DataTypes.STRING,
    primaryKey: true,
    allowNull: false
  },
  variety: DataTypes.STRING,
  ordertype: DataTypes.STRING,
  producttype: DataTypes.STRING,
  duration: DataTypes.STRING,
  price: DataTypes.TEXT,
  triggerprice: DataTypes.TEXT,
  quantity: DataTypes.INTEGER,
  disclosedquantity: DataTypes.INTEGER,
  squareoff: DataTypes.TEXT,
  stoploss: DataTypes.TEXT,
  trailingstoploss: DataTypes.TEXT,
  tradingsymbol: DataTypes.TEXT,
  transactiontype: DataTypes.STRING,
  exchange: DataTypes.STRING,
  status: DataTypes.STRING,
  createdAt: DataTypes.DATE
}, {
  tableName: 'angel_one_clean_orderbook', // maps to the view
  timestamps: false, // views usually don’t have auto timestamps
  underscored: false,
  freezeTableName: true
});

module.exports = angel_one_clean_orderbook;
