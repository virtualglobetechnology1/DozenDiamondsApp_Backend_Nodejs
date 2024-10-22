// const { Op, DataTypes } = require("sequelize");
// const { sequelizeInstance } = require("../../util/database");

// const accoun_deletion_request = sequelizeInstance.define(
//   "accoun_deletion_request",
//   {
//     request_id: {
//       type: DataTypes.INTEGER,
//       primaryKey: true,
//       autoIncrement: true,
//     },
//     user_id: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     user_name: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_email: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_mobile: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     user_email_verify: {
//       type: DataTypes.BOOLEAN,
//       allowNull: false,
//     },
//     created_from: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     admin_rejection_reason: {
//       type: DataTypes.STRING,
//       allowNull: false,
//       defaultValue: "",
//     },
//     status: {
//       type: DataTypes.ENUM("pending", "approved", "rejected"),
//       allowNull: false,
//       defaultValue: "pending",
//     },
//   },
//   {
//     timestamps: true,
//     tableName: "accoun_deletion_request",
//   }
// );

// module.exports = { accoun_deletion_request };
const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")

const dd_account_deletion_requests = sequelizeInstance.define('dd_account_deletion_requests', {
    request_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    admin_rejection_reason: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: '',
    },
    status: {
        type: DataTypes.ENUM('pending', 'approved', 'rejected'),
        allowNull: false,
        defaultValue: 'pending',
    },
    createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.DATE,
    },
    updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.DATE,
    },
    user_name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    user_email: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    user_mobile: {
        type: DataTypes.STRING(15),
        allowNull: false,
    },
    user_email_verify: {
        type: DataTypes.STRING(45),
        allowNull: false,
    },
    created_from: {
        type: DataTypes.STRING(45),
        allowNull: false,
    },
}, {
    tableName: 'dd_account_deletion_requests',
    timestamps: true,
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
});


module.exports = { dd_account_deletion_requests };
