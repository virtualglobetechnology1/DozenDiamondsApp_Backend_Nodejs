require("dotenv").config();

const env = process.env.ENVIRONMENT || "dev";

const getEnvVar = (key) => process.env[key] || "";

const dbConfig = {
  username: getEnvVar(`${env.toUpperCase()}_DB_USERNAME`),
  password: getEnvVar(`${env.toUpperCase()}_DB_PASSWORD`),
  database: getEnvVar(`${env.toUpperCase()}_DB_NAME`),
  host: getEnvVar(`${env.toUpperCase()}_DB_HOST`),
  dialect: "mysql", // Change to 'postgres', 'sqlite', etc., if needed
  logging: false,
};

module.exports = dbConfig;
