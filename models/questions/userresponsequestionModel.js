const { USER_REFRESH_ACCOUNT_TYPE } = require("google-auth-library/build/src/auth/refreshclient");
const userAccountController = require("../../controllers/user/userAccountController");
const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")

const dd_user_response_questions = sequelizeInstance.define('dd_user_question_response', {
    response_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
    },
    user_id:{
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'dd_registrations',
            key: 'reg_id'
        }
    },
    ques_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'dd_questions',
            key: 'ques_id'
        }
    },
    selected_option_index: {
        type: DataTypes.STRING(255),
        allowNull: false
    },
    correct_option_index: {
        type: DataTypes.TINYINT(1),
        allowNull: false
    },
    response_timestamp: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
      },
      isDeletedResponse:{
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: false
      }
      
}, {
    tableName: 'dd_user_question_response',
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
    timestamps: false,  // Ensure Sequelize handles `createdAt` and `updatedAt`
   
});

module.exports = { dd_user_response_questions };
