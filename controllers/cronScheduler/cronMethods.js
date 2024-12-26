const cron = require("node-cron");
const axios = require("axios");
const { errorResponse } = require("../errorhandler/responseHandler");
const { checkOrderCreated } = require("./cronController");
const { dd_registrations } = require("../../util/associations");
const { sendEmailToDevelopers } = require("../../helpers/emailHelper");
const { currentTime } = require("../../helpers/moment");

const scheduleCronJob = async (userId, ladId, res) => {
  try {
    // cron.schedule('* * * * *', async () => {
    //     console.log('Cron job triggered for', userId, ladId);
    //     await checkOrderCreated(userId, ladId);
    //     console.log(`API call made for userId: ${userId}, ladId: ${ladId}`);
    // }, {
    //     scheduled: true,
    //     timezone: "Asia/Kolkata"
    // });

    const blockEmailList = [
      'khomesh.gajbhiye@dozendiamonds.com',
      'khomesh.g@virtualglobetechnology.com',
      'harshal.maheshram@dozendiamonds.com'
    ];

    // const baseUrl = req.base_url

    if (userId) {
      // Query the database to check if the email is in the block list
      const user = await dd_registrations.findOne({
        where: { reg_id: userId }, // Assuming `reg_id` corresponds to `userId`
        attributes: ['reg_email'], // Only retrieve the email field
        raw: true
      });

      if (user && blockEmailList.includes(user.reg_email)) {
        console.log(`Email ${user.reg_email} is in the block list. Timeout skipped.`);
      } else {
        setTimeout(async () => {
          await checkOrderCreated(userId, ladId);
        }, 300000); // 5 minutes

        console.log(
          `Cron job scheduled for userId: ${userId} to execute after 5 minutes`
        );
      }
    }

  } catch (error) {
    return errorResponse(res, 500, "Server Error", error);
  }
};
const sendEmailNotification = (userDetails, actionType, additionalDetails) => {

  try {

    const attachments = [
      {
        filename: "emailVerificationIcon.png",
        path: global.__basedir + "/assets/emailVerificationIcon.png",
        cid: "envelopeLogo@123",
      },
    ];

    const timestamp = currentTime()
    let subject, headerMessage, paragaraphMessage0, paragaraphMessage;

    switch (actionType) {
      case 'LADDER_CREATED':
        subject = `Ladder Created Successfully: Notification`;
        headerMessage = `Ladder Created`;
        paragaraphMessage0 = `A new ladder was successfully created in the Dozen Diamonds system. Below are the details:`;
        paragaraphMessage = `The ladder creation process completed successfully. If you need assistance, contact the technical team.`;
        break;

      case 'LADDER_INITIAL_BUY':
        subject = `Ladder Initial Buy Executed`;
        headerMessage = `Initial Buy Completed`;
        paragaraphMessage0 = `The initial buy for the ladder was successfully executed. Details are as follows:`;
        paragaraphMessage = `The process was completed successfully. Please contact the technical team for further help if required.`;
        break;

      case 'LIMIT_ORDER_CREATED':
        subject = `Limit Order Created Successfully`;
        headerMessage = `Limit Order Created`;
        paragaraphMessage0 = `A new limit order was successfully created in the Dozen Diamonds system. Details are below:`;
        paragaraphMessage = `The process was successful. For further support, reach out to the technical team.`;
        break;

      case 'ORDER_EXECUTED':
        subject = `Order Executed Successfully`;
        headerMessage = `Order Executed`;
        paragaraphMessage0 = `The order was executed successfully in the Dozen Diamonds system. Detailed information is provided below:`;
        paragaraphMessage = `The execution process completed successfully. Feel free to contact the technical team for additional help.`;
        break;

      default:
        subject = `Unknown Action Type`;
        headerMessage = `Unknown Action`;
        paragaraphMessage0 = `An action of unknown type was performed. No specific details are available.`;
        paragaraphMessage = `Please review the system logs or contact the technical team for further investigation.`;
        break;
    }

    sendEmailToDevelopers(
      userDetails.reg_email,
      "cronErrorTemplat",
      subject,
      {
        user: userDetails.reg_username,
        userId: userDetails.reg_id,
        email: userDetails.reg_email,
        errorMessage: 'None',
        timestamp: timestamp,
        paragaraphMessage: paragaraphMessage,
        paragaraphMessage0: paragaraphMessage0,
        headerMessage: headerMessage,
        additionalDetails: additionalDetails,
      },
      attachments,
      userDetails.reg_id
    );
  } catch (error) {

    throw error
  }

};

const checkBlockEmailListAndSendEmail = async (userId, ladId, actionType, res) => {
  try {
    const blockEmailList = [
      'khomesh.gajbhiye@dozendiamonds.com',
      // 'khomesh.g@virtualglobetechnology.com',
      'harshal.maheshram@dozendiamonds.com'
    ];

    if (userId) {
      const userDetails = await dd_registrations.findOne({
        where: { reg_id: userId },
        attributes: ['reg_email', 'reg_username'], // Retrieve email and username
        raw: true
      });

      if (userDetails && blockEmailList.includes(userDetails.reg_email)) {
        console.log(`Email ${userDetails.reg_email} is in the block list. Timeout skipped.`);
      } else {
        console.log(`Action Type: ${actionType} for User: ${userDetails.reg_email}`);
        sendEmailNotification(userDetails, actionType, ladId);
      }
    }

  } catch (error) {
    return errorResponse(res, 500, "Server Error", error);
  }
};


module.exports = { scheduleCronJob, checkBlockEmailListAndSendEmail };
