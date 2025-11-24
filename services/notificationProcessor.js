const nodemailer = require("nodemailer");
const AWS = require("aws-sdk");
// Adjust path as needed
;
const cron = require("node-cron");
const { sendPushNotification } = require("./pushNotificationService");
const { dd_broker } = require("../models/broker/brokerModel");
const { dd_fcm_token } = require("../models/firebase/ddFCMTokenModel");
const { dd_registrations, dd_user_configurations } = require("../util/associations");
const { getNotificationFromRedis } = require("../checkQueue");
const { sendSMS } = require("../controllers/sms/smsService");
const { dd_sms_notification } = require("../models/user/smsNotificationModel");
const emailNotification = require("../models/user/emailNotificationModel");
const { sendEmailLoginUser } = require("../controllers/nodemailer");

const isDifferenceGreaterThan20Hours = (timeStr1, timeStr2) => {
    const time1 = new Date(timeStr1);
    const time2 = new Date(timeStr2);

    if (isNaN(time1.getTime()) || isNaN(time2.getTime())) {
        console.error("Invalid date format:", { time1, time2 });
        return false;
    }

    const differenceMs = Math.abs(time1 - time2);
    const differenceHours = differenceMs / (1000 * 60 * 60); // Convert milliseconds to hours

    return differenceHours > 20;
};


const scheduleHourlyNotifications = (userId, userName, fcmTokens) => {
    let runCount = 0;
    const job = cron.schedule("0 * * * *", async () => {
        if (runCount >= 4) {
            console.log(`Stopping hourly reminders for user ${userId} after 4 executions.`);
            job.stop(); // Stop the cron job after 4 executions
            return;
        }

        console.log(`Sending hourly reminder (${runCount + 1}/4) for user ${userId}...`);
        const data = {
            user: userName.reg_username
        }

        const emailSubject = " Your AngelOne Account Will Be Deactivated Soon";
        const selectedTemplate = "loginReminder";

        const isEmailSent = await sendEmailLoginUser(data, userName.reg_email, emailSubject, selectedTemplate);
        console.log(isEmailSent);

        await emailNotification.create({
            reg_id: userName.reg_id,
            recipient_email: userName.reg_email,
            subject: emailSubject,
            template_name: selectedTemplate,
        })
        const messageText = `Dear ${userName.reg_username}, your AngelOne account will be deactivated in a few hours. Please log in now to continue streeless - trading. - Team Dozen Diamonds.`;
        const smsResponse = await sendSMS("8956757529", messageText);
        const paramsObj = new URLSearchParams(smsResponse);
        const smsGuid = paramsObj.get('guid');

        await dd_sms_notification.create({
            reg_id: userId,
            reg_mobile: userName.reg_mobile,
            message_template: messageText,
            sms_guid: smsGuid
        });
        
        if (fcmTokens.length > 0) {
            await sendPushNotification(
                fcmTokens,
                "Login Required",
                `Dear ${userName.reg_username}, Please login to AngelOne to continue stress-free trading.`
            );
        }
        console.log(`Hourly reminder sent for user ${userId}`);
        runCount++;
    });

    return job;
};

const processNotificationJob = async (job) => {
    try {
        const jobId = job.id;
        const userId = await getNotificationFromRedis(jobId);

        if (!userId) {
            console.error(`User ID not found in Redis for job ${jobId}`);
            return;
        }

        const currentTime = new Date();
        const userBrokerDetails = await dd_broker.findOne({
            attributes: ["updated_at"],
            where: { reg_id: userId, broker_name: "AngelOne" },
        });

        if (!userBrokerDetails || !userBrokerDetails.updated_at) {
            console.error(`Broker details or updated_at not found for user ${userId}`);
            return;
        }

        if (userBrokerDetails?.updated_at) {
            const difference = isDifferenceGreaterThan20Hours(currentTime, userBrokerDetails.updated_at);

            if (!difference) {
                console.log(`User ${userId} logged in within the last 20 hours. No notification sent.`);
                return;
            }

            if (difference) {
                await dd_broker.update(
                    { broker_warning_status: "INACTIVE" },
                    { where: { reg_id: userId, broker_name: "AngelOne" } }
                );

                await dd_user_configurations.update(
                   { broker_id: null},
                    { where: { reg_id: userId } }
                );

                const fcmTokenDetails = await dd_fcm_token.findAll({
                    attributes: ["fcm_token"],
                    where: { fcm_user_id: userId },
                    raw: true,
                });

                const userName = await dd_registrations.findOne({
                    attributes: ["reg_username", "reg_email", "reg_mobile", "reg_id"],
                    where: { reg_id: userId },
                    raw: true,
                });

                const fcmTokens = fcmTokenDetails.map((token) => token.fcm_token);


                const emailSubject = "Your AngelOne Account Will Be Deactivated Soon";
                const selectedTemplate = "loginReminder";
                const data = {
                    user: userName.reg_username
                }
                const isEmailSent = await sendEmailLoginUser(data, userName.reg_email, emailSubject, selectedTemplate);
                // Send email notification
                await emailNotification.create({
                    reg_id: userName.reg_id,
                    recipient_email: userName.reg_email,
                    subject: emailSubject,
                    template_name: selectedTemplate,
                })
                const messageText = `Dear ${userName.reg_username}, your AngelOne account will be deactivated in a few hours. Please log in now to continue streeless - trading. - Team Dozen Diamonds.`;
                const smsResponse = await sendSMS("8600264697", messageText);
                const paramsObj = new URLSearchParams(smsResponse);
                const smsGuid = paramsObj.get('guid');

                await dd_sms_notification.create({
                    reg_id: userId,
                    reg_mobile: userName.reg_mobile,
                    message_template: messageText,
                    sms_guid: smsGuid
                });

                if (fcmTokens.length > 0) {
                    await sendPushNotification(
                        fcmTokens,
                        "Login Required",
                        `Dear ${userName.reg_username}, Please login to AngelOne to continue stress-free trading.`
                    );
                } else {
                    console.log(`No FCM tokens found for user ${userId}`);
                }


                const jobInstance = scheduleHourlyNotifications(userId, userName, fcmTokens);
                console.log(`Scheduled hourly notifications for user ${userId}`);

                return jobInstance; // Return the job instance if needed

            }
        } else {
            throw new Error("Updated at time not found or user broker not found.");
        }
    } catch (error) {
        console.error("Error processing notification job:", error);
        throw error;
    }
};

module.exports = { processNotificationJob };

