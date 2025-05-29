const { Sequelize } = require("sequelize");
const dbConfig = require("../config/config");
const { customDataBaseQueryLogger } = require("./logger");

const sequelizeInstance = new Sequelize(
  dbConfig.database || "prod_dozendiamonds",
  dbConfig.username || "dbadmin",
  dbConfig.password || "123#dozenDiamonds",
  {
    dialect: dbConfig.dialect,
    host: dbConfig.host || "dd-rds-production-final-v1.czawuikwk0ob.ap-south-1.rds.amazonaws.com",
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
