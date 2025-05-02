const { Sequelize } = require("sequelize");
const dbConfig = require("../config/config");
const { customDataBaseQueryLogger } = require("./logger");

const sequelizeInstance = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  {
    dialect: dbConfig.dialect,
    host: dbConfig.host,
    port: 3306,
    pool: {
      max: 30,
      min: 0,
      acquire: 60000,
      idle: 2000,
    },
    timezone: "-05:30",
    logging: customDataBaseQueryLogger,
  }
);

sequelizeInstance
  .authenticate()
  .then(() => {
    console.log("Database connection has been established successfully.");
  })
  .catch((error) => {
    console.error("Unable to connect to the database:", error);
  });

module.exports = { sequelizeInstance };
