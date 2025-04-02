const winston = require("winston");
const path = require("path");

const errorLogger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.errors({ stack: true }), // ✅ Capture stack trace
    winston.format.printf(({ timestamp, level, message, stack }) => {
      // Include stack trace if available, otherwise just the message
      return stack
        ? `${timestamp} [${level.toUpperCase()}]: ${message}\nStack Trace:\n${stack}`
        : `${timestamp} [${level.toUpperCase()}]: ${message}`;
    })
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(__dirname, "request.log"),
      level: "info",
    }),
    new winston.transports.File({
      filename: path.join(__dirname, "error.log"),
      level: "error",
    }),
    new winston.transports.Console({
      format: winston.format.simple(),
    }),
  ],
});

module.exports = { errorLogger };
