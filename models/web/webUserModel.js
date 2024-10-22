// const { sequelizeInstance } = require("../../util/database");
// const { Sequelize, DataTypes, Model, Op } = require("sequelize");

// const web_user_details = sequelizeInstance.define(
//   "dd_web_user_details",
//   {
//     web_user_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     web_user_email: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     web_user_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     web_user_city: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     web_user_phone: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     // web_user_notify_about  :{
//     //     type: DataTypes.INTEGER,
//     //    allowNull:false
//     // },
//     web_password: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     verified_email: {
//       type: DataTypes.BOOLEAN,
//       defaultValue: false,
//       allowNull: false,
//     },
//     token: {
//       type: DataTypes.STRING,
//       defaultValue: null,
//       allowNull: false,
//     },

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
//   },
//   {
//     timestamps: true,
//     tableName: "dd_web_user_details",
//   }
// );

// module.exports = { web_user_details };
