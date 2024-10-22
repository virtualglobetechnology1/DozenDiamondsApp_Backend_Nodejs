// // const Sequelize = require('sequelize');
// // const windston = require("winston")

// const { user_activity } = require("../models/Activity/activityModel")
// const {sequelizeInstance} = require('../util/database');


// const winston = require('winston');
// // const WinstonTransportSequelize = require('winston-transport-sequelize');
// // const Sequelize = require('sequelize');
// // // const sequelize = new Sequelize();

// // const options = {
// //   sequelize: sequelizeInstance, // sequelize instance [required]
// //   tableName: 'dd_user_activity', // default name
// // //   meta: { project: 'myProject' }, // meta object defaults
// // //   fields: { meta: Sequelize.JSONB }, // merge model fields
// // //   modelOptions: { timestamps: true }, // merge model options
// // }

// // const logger = new winston.createLogger({
// //   transports: [
// //     new WinstonTransportSequelize(options)
// //   ]
// // });
// const logger = winston.createLogger({
//     transports: [
//         new winston.transports.Console({
//             level: "info",
//             format : winston.format.combine(winston.format.timestamp() ,winston.format.json())
//         }),
//         new winston.transports.File({
//             filename: "user_Activity.log",
//             level: "info",
//             format: winston.format.combine(winston.format.timestamp(), winston.format.json())
//         }),
        
//     ]
// })


// module.exports= logger