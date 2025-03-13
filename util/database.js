const { Sequelize } = require("sequelize");
const dotenv = require("dotenv");
dotenv.config();

const sequelizeInstance = new Sequelize(
  process.env.RDS_DATABASE_NAME,
  process.env.RDS_DATABASE_ADMIN,
  process.env.RDS_DATABASE_PASSWORD,
  {
    dialect: process.env.RDS_DATABASE_DIALECT,
    host: process.env.RDS_DATABASE_HOST,
    port: process.env.RDS_DATABASE_PORT,
    pool: {
      max: 30, // Maximum number of connections in the pool
      min: 0, // Minimum number of connections in the pool
      acquire: 60000, // Maximum time (ms) Sequelize will wait to acquire a connection
      idle: 10000, // Maximum time (ms) a connection can be idle before being released
    },
    timezone: "-05:30",
    logging: false,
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
