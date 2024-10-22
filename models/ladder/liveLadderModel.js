// const {sequelizeInstance} = require('../../util/database');
// const {Sequelize, DataTypes, Model, Op} = require('sequelize');

//     const user_ladder = sequelizeInstance.define("dd_user_ladder", {

//         live_lad_id: {
//             type: DataTypes.INTEGER,
//             primaryKey: true,
//             autoIncrement: true
//         },

//         user_id:{
//            type: DataTypes.INTEGER,
//             // references: {
//             //      model: { tableName: 'dd_registrations' },
//             //     key: 'id'
//             // },
//             // onDelete: 'CASCADE',
//             // onUpdate: 'CASCADE',
//         allowNull : false
//         },
//         live_lad_name :{
//             type: DataTypes.STRING,
//              defaultValue: "Ladder 1",
//             allowNull : true
//         },
//         live_lad_ticker :{
//             type: DataTypes.STRING,
//             allowNull : false
//         },
//         lad_initial_buy_quantity :{
//             type : DataTypes.INTEGER,
//             allowNull : false
//         },
//         lad_initial_purchase_price:{
//            type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_target_price :{
//            type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_default_buy_sell_quantity:{
//            type : DataTypes.INTEGER,
//             allowNull : false
//         },
//         lad_minimum_price:{
//           type: DataTypes.DOUBLE,
//            defaultValue: 0,
//         },
//         lad_status:{
//            type : DataTypes.ENUM('ACTIVE',"INACTIVE"),
//            defaultValue: "INACTIVE",
//         },
//         lad_market_order:{
//            type : DataTypes.BOOLEAN,
//            defaultValue: false,
//         },
//         lad_cash_needed:{
//             type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_max_purchase_cash_gain:{
//            type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_cash_left:{
//            type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_cash_initial_allocated:{
//            type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_stocks_bought_after_inital_purchase:{
//           type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_cash_gain_for_new_stock:{
//            type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_cash_gain_for_all_stock:{
//            type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_cash_gain_for_initial_purchase:{
//             type: DataTypes.DOUBLE,
//             allowNull : false
//         },
//         lad_step_size:{
//             type: DataTypes.INTEGER,
//             allowNull : false
//         },
//         lad_reinvest_extra_cash:{
//            type : DataTypes.BOOLEAN,
//            defaultValue: false,
//         },
//         lad_trading_status:{
//            type : DataTypes.BOOLEAN,
//            defaultValue: false,
//         },
//         lad_created_at: {
//             type: 'TIMESTAMP',
//             defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
//         }

//     }, {
//          timestamps :false,
//         tableName:"dd_user_ladder",
//     })

//  module.exports={user_ladder}

//Gajbhiye
