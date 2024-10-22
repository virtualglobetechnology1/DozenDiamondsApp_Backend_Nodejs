// const {sequelizeInstance} = require('../../util/database');
// const {Sequelize, DataTypes, Model, Op} = require('sequelize');

//     const user_stock_order = sequelizeInstance.define("dd_user_stock_order", {

//         order_id: {
//             type: DataTypes.INTEGER,
//             primaryKey: true,
//             autoIncrement: true 
//         },
//         order_stock_name:{
//             type: DataTypes.STRING,
//             allowNull : true
//         },
//         order_ladder_name:{
//             type: DataTypes.STRING,
//             allowNull : true
//         },
//         order_stock_qty :{
//             type: DataTypes.INTEGER,
//             allowNull : true
//         },
//         order_buy_price :{
//             type: DataTypes.DOUBLE(7,2),
//             allowNull : true
//         },
//         order_sell_price :{
//             type: DataTypes.DOUBLE(7,2),
//             allowNull : true
//         },
//         order_type :{
//             type: DataTypes.ENUM("BUY","SELL"),
//             allowNull : true
//         },
//         order_total_cost :{
//             type: DataTypes.DOUBLE(7,2),
//             allowNull : true
//         },
//         order_remaning_cash :{
//             type: DataTypes.INTEGER,
//             allowNull : true
//         },
//         open_order_status :{
//             type: DataTypes.BOOLEAN,
//             defaultValue: true,
//         },
//         user_id :{
//             type: DataTypes.INTEGER,
//             allowNull : true
//         },
//     //     act_timestamp: {
//     //     type: 'TIMESTAMP',
//     //     defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
//     //     allowNull: false
//     //   },
//     //     createdAt: {
//     //     type: 'TIMESTAMP',
//     //     defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
//     //     allowNull: false
//     //   },
//     //   updatedAt: {
//     //     type: 'TIMESTAMP',
//     //     defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
//     //     allowNull: false
//     //   } 
//     },
//      {
//          timestamps :true,
//         tableName:"dd_user_stock_order",
       
//         })


//  module.exports={user_stock_order}

