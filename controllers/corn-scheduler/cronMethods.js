const cron = require("node-cron");
const axios = require("axios");
const { errorResponse } = require("../errorhandler/responseHandler");
const { checkOrderCreated } = require("./cronController");
const { dd_registrations } = require("../../util/associations");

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

    const baseUrl = req.base_url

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
          await checkOrderCreated(userId, ladId, baseUrl);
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

module.exports = { scheduleCronJob };
