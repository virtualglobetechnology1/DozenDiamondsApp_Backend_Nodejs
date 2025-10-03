const { Sequelize } = require("sequelize");
const dbConfig = require("../config/config");
const { customDataBaseQueryLogger } = require("./logger");

const sequelizeInstance = new Sequelize(
  dbConfig.database ||  "dev_dozen_diamonds",
  dbConfig.username || "admin",
  dbConfig.password || "123#dozenDiamonds",
  {
    dialect: dbConfig.dialect || "mysql",
    host: dbConfig.host ||  "database-1.czawuikwk0ob.ap-south-1.rds.amazonaws.com",
    port: 3306,
    pool: {
      max: 30,
      min: 0,
      acquire: 60000,
      idle: 2000,
    },
    timezone: "-05:30",
    // logging: customDataBaseQueryLogger,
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
