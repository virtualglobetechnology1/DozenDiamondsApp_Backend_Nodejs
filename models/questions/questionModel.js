const { sequelizeInstance } = require("../../util/database");
const { Sequelize, DataTypes, Model, Op } = require("sequelize")

const dd_questions = sequelizeInstance.define('dd_questions', {
    ques_id:{
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
       
    },
    question_test:{
        type: DataTypes.STRING(255),
        allowNull: false
    },
    options:{
        type: DataTypes.JSON,
        allowNull: false
    },
    question_type:{
        type: DataTypes.STRING(255),
        allowNull: false
    },
    correct_option_index:{
        type: DataTypes.INTEGER,
        allowNull: false
    },
    deletequestion: {
        type: DataTypes.TINYINT,
        allowNull: false,
        defaultValue: false
    }
   
}, {
    tableName: 'dd_questions',
    charset: 'utf8mb4',
    collate: 'utf8mb4_0900_ai_ci',
    timestamps: false,  // Ensure Sequelize handles `createdAt` and `updatedAt`
   
});
   
module.exports = { dd_questions };