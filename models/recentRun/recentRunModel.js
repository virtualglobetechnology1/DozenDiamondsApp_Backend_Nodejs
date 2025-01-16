const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize");




const dd_recent_run = sequelizeInstance.define(
    "dd_recent_run",
    {
        RecentUnique_run_id:{
          type:DataTypes.INTEGER,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        user_id:{
            type:DataTypes.INTEGER
        },
        recent_run_id:{
            type:DataTypes.INTEGER,
            references: {
                model: "dd_run",
                key: "run_id",
              },
        },
        trading_mode: {
            type: DataTypes.ENUM('SIMULATION-PAPER', 'REALTIME-PAPER', 'REAL'),
            allowNull: false,
          },
        
    }, {
        tableName: 'dd_recent_run',
        charset: 'utf8mb4',
        collate: 'utf8mb4_0900_ai_ci',
        timestamps: false
    }
)



module.exports = {dd_recent_run};


