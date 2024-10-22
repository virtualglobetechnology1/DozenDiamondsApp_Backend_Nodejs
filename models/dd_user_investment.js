// const {sequelizeInstance} = require('../util/database');
// const {Sequelize, DataTypes, Model, Op} = require('sequelize');

// const dd_user_investment = sequelizeInstance.define('dd_user_investment',{
//     invest_id:{
//         type:DataTypes.INTEGER,
//         primaryKey:true,
//         autoIncrement:true
//     },
//     invest_user_reg_id:{
//         type:DataTypes.INTEGER,
//     },
//     invest_invested_amount:{
//         type:DataTypes.INTEGER
//     },
//     invest_allocated_amount:{
//         type:DataTypes.INTEGER
//     },
//     invest_remaining_amount:{
//         type:DataTypes.INTEGER
//     },
//     invest_profit:{
//         type:DataTypes.INTEGER
//     },
//     invest_loss:{
//         type:DataTypes.INTEGER
//     },
//     invest_timestamp:{
//         type:DataTypes.DATE
//     }
// },
// {
//  tableName:'dd_user_investment',
//  timestamps:false
// });

// module.exports = {dd_user_investment}