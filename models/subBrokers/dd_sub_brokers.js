const { sequelizeInstance } = require('../../util/database');
const { Sequelize, DataTypes, Model, Op } = require('sequelize');

  const dd_sub_brokers = sequelizeInstance.define(
    "dd_sub_brokers",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      broker_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      sub_broker_name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      abbreviation: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      broker_code: {
         type: DataTypes.STRING(50),
          allowNull: true, 
      }
    },
    {
      tableName: "dd_sub_brokers",
      timestamps: true, 
    }
  );

  dd_sub_brokers.associate = (models) => {
    dd_sub_brokers.belongsTo(models.broker_list, {
      foreignKey: "broker_id",
      onDelete: "CASCADE",
    });
  };



module.exports = {dd_sub_brokers};