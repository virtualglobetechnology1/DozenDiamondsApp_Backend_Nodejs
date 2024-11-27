
const cron = require('node-cron');
const axios = require('axios');
const { errorResponse } = require('../errorhandler/responseHandler');
const { checkOrderCreated } = require('./cronController');

const scheduleCronJob = async (userId, ladId) => {


    try {
        // cron.schedule('* * * * *', async () => {
        //     console.log('Cron job triggered for', userId, ladId);
        //     await checkOrderCreated(userId, ladId);
        //     console.log(`API call made for userId: ${userId}, ladId: ${ladId}`);
        // }, {
        //     scheduled: true,
        //     timezone: "Asia/Kolkata"
        // });
        setTimeout(async () => {
            await checkOrderCreated(userId, ladId, res);
        }, 300000); // 5 minutes

        // setTimeout(async () => {
        //     await checkOrderCreated(userId, ladId);
        // }, 120000); // 2 minutes


        console.log(`Cron job scheduled for userId: ${userId} to execute after 2 minutes`);
    } catch (error) {

        return errorResponse(res, 500, "Server Error", error)
    }
}

module.exports = { scheduleCronJob }