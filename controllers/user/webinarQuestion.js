const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
  NotFoundError,
} = require("../errorhandler/responseHandler.js");

const { Sequelize, QueryTypes } = require('sequelize');
const { dd_questions } = require('../../models/questions/questionModel');
const { sequelizeInstance } = require("../../util/database.js");
const { dd_user_response_questions } = require("../../models/questions/userresponsequestionModel.js");
const { dd_user_configurations } = require("../../util/associations.js");
const { webinarOtpQueue, getOtpFromRedis } = require("../../checkQueue.js");
const { WEBINAR_OTP_TIME } = require("../../helpers/constants/queueContant.js");


const AddQuestions = async (req, res) => {
    try {
       
         const { question_test ,options, correct_option_index ,question_type} = req.body;
         
          const insertedQuestions = await dd_questions.create({ question_test ,options, correct_option_index,question_type});

   return successResponse(res, 201, "Questions Added Successfully", insertedQuestions);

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
    const questions = await dd_questions.findAll({
      attributes: ['ques_id', 'question_test', 'options', 'question_type'],
      where: { deletequestion: false },
      order: Sequelize.literal('RAND()'),
      limit: 15,
      raw: true
    });
    return successResponse(res, 200, "Questions Fetched Successfully", questions);
  } catch (error) {
    console.error('Error fetching questions:', error);
    return errorResponse(res, new InternalServerError(error.message));
  }
};


const addUserQuestionResponse = async (req, res) => {
      try {
      const userId = req.params.id;
      const { userResponse } = req.body;

      if (!Array.isArray(userResponse) || userResponse.length === 0) {
        return res.status(400).json({ message: "userResponse array is required and cannot be empty." });
      } 

      if (userId) {
        await dd_user_response_questions.update(
          { isDeletedResponse: true },
          { where: { user_id: userId } }
        );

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
      const correctCount = await dd_user_response_questions.count({
        where: {
          user_id: userId,
          correct_option_index: 1,
          isDeletedResponse:0
        },
      });

      const InCorrectCount = await dd_user_response_questions.count({
        where: {
          user_id: userId,
          correct_option_index: 0,
          isDeletedResponse:0
        },
      });

      if (correctCount >= 12) {
        const userConfiguration = await dd_user_configurations.findOne({
          where: { reg_id: userId },
          attributes: ['trading_mode'],
          raw: true
        });
  
        if (userConfiguration ) {
          await dd_user_configurations.update(
            { isQuestionSolvedInRealTrade: true },
            { where: { reg_id: userId } }
          );
        }
      }

      return successResponse(res, 200, "User responses inserted successfully.",  {
        correctAnswers: correctCount ,
        incorrect_answers: InCorrectCount,
        status: correctCount >= 12 ? "Passed" : "Failed"});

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

          const InCorrectCount = await dd_user_response_questions.count({
            where: {
              user_id: userId,
              correct_option_index: 0,
            },
          });



          console.log(correctCount,"correctCount");
          
      
          return successResponse(res, 200, "User responses fetched successfully.", {
            correct_answers: correctCount,
            incorrect_answers: InCorrectCount,
            status: correctCount >= 12 ? "Passed" : "Failed"
          });
    } catch (error) {
        console.error('Error inserting user responses:', error);
        return errorResponse(res, new InternalServerError(error.message));
    }
}

const deleteQuestions = async (req, res) => {
    try {
        const questionId = req.params.id;
        if (!questionId) {
            return errorResponse(res, new BadRequestError("Question ID is required."));
        }

        const question = await dd_questions.findByPk(questionId);
        if (!question) {
            return errorResponse(res, new NotFoundError("Question not found."));
        }
        await dd_questions.update({ deletedquestion: true }, ({ where: { ques_id: questionId } }));
        return successResponse(res, 200, "Question deleted successfully.");
    } catch (error) {
        console.error('Error deleting question:', error);
        return errorResponse(res, new InternalServerError(error.message));
    }
}


const validateWebinarOtp = async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      throw new BadRequestError("userId is required.");
    }
    const webinarOtpQueueName = `${process.env.REDIS_WEBINAR_OTP_QUEUE_NAME}`;
    const { otp } = req.body;

    if (!otp) {
      return errorResponse(res, new BadRequestError("OTP is required."));
    }

    const job = await webinarOtpQueue.getJob(webinarOtpQueueName);
    let webinarOtpData = null;
    if (job?.id) {
      const jobId = job.id;
      webinarOtpData = await getOtpFromRedis(jobId);
      const webinarOtp = webinarOtpData.OTP.toString();
      const userOtp = otp.toString();
      console.log("webinarOtp", webinarOtp);

      if (userOtp == webinarOtp) {
        await dd_user_configurations.update(
          { webinar_otp_verified: true },
          { where: { reg_id: userId } }
        );
        return successResponse(res, 200, "Webinar OTP validated successfully.", webinarOtpData);
      } else {
        return errorResponse(res, new BadRequestError("Invalid webinar otp, please type valid webinar otp."));
      }

    } else {
      throw new InternalServerError("Webinar OTP has been expired, please try again after some time or contact support");
    }

  } catch (error) {
    return errorResponse(res, error, req.url);
  }
}

const addWebinarOtp = async (req, res) => {
  try {
    const webinarOtpQueueName = `${process.env.REDIS_WEBINAR_OTP_QUEUE_NAME}`;
    const webinarSecretKey = `${process.env.WEBINAR_SECRET_KEY}`;
    const { otp, secret_key } = req.body;

    if (!otp) {
      throw new BadRequestError("OTP is required.");
    }
    else if (!secret_key) {
      throw new BadRequestError("secret_key is required.");
    }

    if (secret_key.toString() !== webinarSecretKey.toString()) {
      return errorResponse(res, new BadRequestError("Invalid secret key, please enter valid secret key."));
    }

    const job = await webinarOtpQueue.getJob(webinarOtpQueueName);
    if (job?.id) {
      await job.remove();
    }

    const time = new Date();
    const otpObject = {
      OTP: otp.toString(),
      createdTime: time
    }

    await webinarOtpQueue.add(otpObject, {
      delay: 1000 * 60 * 60 * 24 * WEBINAR_OTP_TIME,
      jobId: `${webinarOtpQueueName}`,
      removeOnComplete: true,
    });

    return successResponse(res, 200, `Webinar OTP added successfully and will be expired after ${WEBINAR_OTP_TIME} days.`, otpObject);

  } catch (error) {
    console.error('Error inserting user responses:', error);
    return errorResponse(
      res,
      error,
      req.url
    );
  }
}

const removeWebinarOtp = async (req, res) => {
  try {
    const webinarSecretKey = `${process.env.WEBINAR_SECRET_KEY}`;
    const { secret_key } = req.body;
    if (secret_key) {
      if (secret_key.toString() !== webinarSecretKey.toString()) {
        return errorResponse(res, new BadRequestError("Invalid secret key, please enter valid secret key."));
      }
    } else {
      throw new BadRequestError("secret_key is required.");
    }
    const webinarOtpQueueName = `${process.env.REDIS_WEBINAR_OTP_QUEUE_NAME}`;
    const job = await webinarOtpQueue.getJob(webinarOtpQueueName);
    let otpData = null;
    if (job?.id) {
      const time = new Date();
      const jobId = job.id;
      otpData = await getOtpFromRedis(jobId);
      otpData.deletedTime = time;
      await job.remove();
    } else {
      throw new BadRequestError("OTP not found, you have to add OTP");
    }

    return successResponse(res, 200, "Webinar OTP successfully removed successfully.", otpData);
  } catch (error) {
    console.error('Error removing webinar otp', error);
    return errorResponse(
      res,
      error,
      req.url
    );
  }
}

const getWebinarOtp = async (req, res) => {
  try {
    const webinarSecretKey = `${process.env.WEBINAR_SECRET_KEY}`;
    const { secret_key } = req.body;
    if (secret_key) {
      if (secret_key.toString() !== webinarSecretKey.toString()) {
        return errorResponse(res, new BadRequestError("Invalid secret key, please enter valid secret key."));
      }
    } else {
      throw new BadRequestError("secret_key is required.");
    }

    const webinarOtpQueueName = `${process.env.REDIS_WEBINAR_OTP_QUEUE_NAME}`;
    const job = await webinarOtpQueue.getJob(webinarOtpQueueName);
    let webinarOtpData = null;
    if (job?.id) {
      const jobId = job.id;
      webinarOtpData = await getOtpFromRedis(jobId);
    } else {
      throw new BadRequestError("OTP not found, you have to add OTP");
    }

    return successResponse(res, 200, "Webinar OTP found", webinarOtpData);
  } catch (error) {
    console.error('Error removing webinar otp', error);
    return errorResponse(
      res,
      error,
      req.url
    );
  }
}

module.exports = {
  AddQuestions,
  getQuestions,
  addUserQuestionResponse,
  getUserResponse,
  deleteQuestions,
  validateWebinarOtp,
  addWebinarOtp,
  removeWebinarOtp,
  getWebinarOtp
}
