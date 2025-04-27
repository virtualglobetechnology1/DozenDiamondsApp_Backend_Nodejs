const fs = require("fs");
const path = require("path");

const logFilePath = path.join(__dirname, "../logs/sql-queries.log");

const customDataBaseQueryLogger = (query) => {
  const timestamp = new Date().toISOString(); // ISO timestamp
  const logMessage = `[${timestamp}] ${query}\n`;

  fs.appendFile(logFilePath, logMessage, (err) => {
    if (err) {
      console.error("Failed to write SQL log:", err);
    }
  });
};

module.exports = { customDataBaseQueryLogger };
