const { DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const angel_one_user_rms_limit = sequelizeInstance.define(
  "angel_one_user_rms_limit",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    reg_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "dd_registrations",
        key: "reg_id",
      },
    },
    net: DataTypes.DECIMAL(20, 2),
    availablecash: DataTypes.DECIMAL(20, 2),
    availableintradaypayin: DataTypes.DECIMAL(20, 2),
    availablelimitmargin: DataTypes.DECIMAL(20, 2),
    collateral: DataTypes.DECIMAL(20, 2),
    m2munrealized: DataTypes.DECIMAL(20, 2),
    m2mrealized: DataTypes.DECIMAL(20, 2),
    utiliseddebits: DataTypes.DECIMAL(20, 2),
    utilisedspan: DataTypes.DECIMAL(20, 2),
    utilisedoptionpremium: DataTypes.DECIMAL(20, 2),
    utilisedholdingsales: DataTypes.DECIMAL(20, 2),
    utilisedexposure: DataTypes.DECIMAL(20, 2),
    utilisedturnover: DataTypes.DECIMAL(20, 2),
    utilisedpayout: DataTypes.DECIMAL(20, 2),
  },
  {
    tableName: "angel_one_user_rms_limit",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

module.exports = angel_one_user_rms_limit;
