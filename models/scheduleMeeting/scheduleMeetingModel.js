// const { sequelizeInstance } = require("../../util/database");
// const { DataTypes } = require("sequelize");
// const ScheduleMeeting = sequelizeInstance.define(
//   "dd_web_schedule_meeting",
//   {
//     id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//       allowNull: false, // Add allowNull for primary key
//     },
//     fullName: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     email: {
//       type: DataTypes.STRING,
//       allowNull: false,
//       validate: {
//         isEmail: {
//           msg: "Invalid email format",
//         },
//       },
//     },
//     fromDateTime: {
//       type: DataTypes.DATE,
//       allowNull: false,
//     },
//     toDateTime: {
//       type: DataTypes.DATE,
//       allowNull: false,
//     },
//     title: {
//       // Assuming you want to add a title for the meeting
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     duration: {
//       type: DataTypes.ENUM("15mins", "30mins", "60mins"),
//       allowNull: false,
//     },
//     city: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     createdAt: {
//       type: DataTypes.DATE,
//       allowNull: false,
//       defaultValue: sequelizeInstance.literal("CURRENT_TIMESTAMP"),
//     },
//   },
//   {
//     tableName: "dd_web_schedule_meeting",
//     timestamps: false,
//   }
// );

// module.exports = ScheduleMeeting;
