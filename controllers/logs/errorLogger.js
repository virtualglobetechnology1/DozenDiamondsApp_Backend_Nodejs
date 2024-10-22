const winston = require("winston")
const path = require("path")


const errorLogger = winston.createLogger({
    level: "info",
    format: winston.format.combine(
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.printf(({ timestamp, level, message }) => {
            return `${timestamp} [${level.toUpperCase()}]: ${message}`;
        })),

    transports: [
        new winston.transports.File({
            filename: path.join(__dirname, 'request.log'),
            level: 'info'
        }),
        new winston.transports.File({
            filename: path.join(__dirname, 'error.log'),
            level: 'error'
        }),
        // Log everything to the console as well
        new winston.transports.Console({
            format: winston.format.simple(),
        }),
    ]
})

module.exports = { errorLogger }