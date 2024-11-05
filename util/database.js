const { Sequelize } = require("sequelize");

const sequelizeInstance = new Sequelize(
  "dozendiamond1",
  "dbadmin",
  "supersecretpassword",
  {
    dialect: "mysql",
    host: "mjp-rds-db.cquf5wjduj4w.ap-south-1.rds.amazonaws.com",
    port: 3306,
    pool: {
      max: 10,         // Maximum number of connections in the pool
      min: 0,          // Minimum number of connections in the pool
      acquire: 60000,  // Maximum time (ms) Sequelize will wait to acquire a connection
      idle: 10000      // Maximum time (ms) a connection can be idle before being released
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
