const { Sequelize, DataTypes } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");

const dd_fcm_token = sequelizeInstance.define(
  "dd_fcm_token",
  {
    fcm_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    fcm_user_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // or false depending on your requirements
    },
    fcm_token: {
      type: DataTypes.STRING(255),
      allowNull: true, // or false depending on your requirements
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "dd_fcm_token", // Specify the table name
    timestamps: false, // If you don't want Sequelize to manage createdAt and updatedAt
    indexes: [
      {
        fields: ["fcm_user_id"],
        name: "idx_fcm_user_id",
      },
    ],
  }
);
module.exports = { dd_fcm_token };
