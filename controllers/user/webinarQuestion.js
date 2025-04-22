const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
  NotFoundError,
} = require("../errorhandler/responseHandler.js");

const { Sequelize ,QueryTypes  } = require('sequelize');
const { dd_questions } = require('../../models/questions/questionModel');
const { sequelizeInstance } = require("../../util/database.js");
const { dd_user_response_questions } = require("../../models/questions/userresponsequestionModel.js");


const AddQuestions = async (req, res) => {
    try {
       

    
          const questions = req.body.questions; // Array of question objects
         
          
          const insertedQuestions = await Promise.all(
            questions.map(async (q) => {
                console.log(typeof q.correct_option_index,"24");
                
              const query = `
                INSERT INTO dd_questions (question_test, options, correct_option_index)
                VALUES (?, ?, ?)
              `;
              const replacements = [
                q.question_test,
                JSON.stringify(q.options),
                typeof q.correct_option_index === 'number' ? q.correct_option_index : 0
              ];
      
      
                await sequelizeInstance.query(query, {
                replacements
              });
                // return inserted question object
            })
          );
    res.status(200).json({ success: true, data: insertedQuestions });
    } catch (error) {
        console.error('Error inserting questions:', error);
        res.status(500).json({
          success: false,
          message: 'Internal Server Error. Could not insert questions.',
        });
    }
}

const getQuestions = async (req, res) => {
    try {
        const questions = await dd_questions.findAll({attributes: ['ques_id', 'question_test', 'options','question_type']},{raw: true});
        return successResponse(res, 200, "Questions Fetched Successfully", questions);
    } catch (error) {
        console.error('Error fetching questions:', error);
        return errorResponse(res, new InternalServerError(error.message));
    }
}


const addUserQuestionResponse = async (req, res) => {
      try {
      const userId = req.params.id;
      const { userResponse } = req.body;

      if (!Array.isArray(userResponse) || userResponse.length === 0) {
        return res.status(400).json({ message: "userResponse array is required and cannot be empty." });
      }
  
      const insertedResponses = await Promise.all(
        userResponse.map(async (response) => {
          const { quesId, selectedOptionIndex } = response;
  
          // Find the correct option index from the question table
          const question = await dd_questions.findOne({
            where: { ques_id: quesId },
            attributes: ['correct_option_index']
          });
  
          if (!question) {
            throw new Error(`Question with ID ${quesId} not found.`);
          }
          const correctOptionIndex = question.correct_option_index;
          const isCorrect = selectedOptionIndex === correctOptionIndex ? 1 : 0;
          // Insert response into the user_question_response table
          return await dd_user_response_questions.create({
            user_id: userId,
            ques_id: quesId,
            selected_option_index: selectedOptionIndex,
            correct_option_index: isCorrect 
          });
        })
      );
  
      return successResponse(res, 200, "User responses inserted successfully.", insertedResponses);

      } catch (error) {
        console.error('Error inserting user responses:', error);
        return errorResponse(res, new InternalServerError(error.message));
      }
}

const getUserResponse = async (req, res) => {
    try {
        const userId = req.params.id;
        
        const correctCount = await dd_user_response_questions.count({
            where: {
              user_id: userId,
              correct_option_index: 1,
            },
          });

          console.log(correctCount,"correctCount");
          
      
          return successResponse(res, 200, "User responses fetched successfully.", {
            correctAnswers: correctCount,
          });
       
    } catch (error) {
        console.error('Error inserting user responses:', error);
        return errorResponse(res, new InternalServerError(error.message));
    }
}
module.exports = {
    AddQuestions,
    getQuestions,
    addUserQuestionResponse,
    getUserResponse
}
