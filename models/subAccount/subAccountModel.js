// const { sequelizeInstance } = require('../../util/database');
// const { Sequelize, DataTypes, Model, Op } = require('sequelize');





// const dd_sub_account = sequelizeInstance.define("dd_sub_account", {
//     sub_acc_id: {
//         type: DataTypes.INTEGER,
//         primaryKey: true,
//         autoIncrement: true
//     },
//     sub_acc_name: {
//         type: DataTypes.STRING(256),
//     },
//     reg_id: {
//         type: DataTypes.INTEGER,
//         allowNull: false
//     }

// }, {
//     tableName: 'dd_sub_account',
//     timestamps: true
// }
// );

// // dd_sub_account.belongsTo(dd_registrations ,{foreignKey:"reg_id" ,as:"user"});

// // sub_accounts.associations = (models) => {

// //     sub_accounts.belongsTo(models.dd_registrations ,{foreignKey:"reg_id" ,as:"sub_accounts"})
// // }
// module.exports = { dd_sub_account }
