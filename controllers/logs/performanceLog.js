const winston = require('winston');

const performanceLogger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    transports: [
        new winston.transports.File({ filename: 'performance.log' }),
    ],
});


module.exports = { performanceLogger }