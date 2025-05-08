

const { sendEmailToContact, sendEmailToSubscribedUser } = require('../nodemailer');
const { dd_sms_notification } = require('../../models/user/smsNotificationModel');
const { getUsersToNotifyForSubscriptionExpiry } = require('../paymentGateway/razorpayMethods');
const { sendSMS } = require('../sms/awsSnsController');
const emailNotification = require('../../models/user/emailNotificationModel');

 async function runSubscriptionExpiryNotification() {
  console.log('Running subscription expiry notification cron...');

  const usersToNotify = await getUsersToNotifyForSubscriptionExpiry();
  console.log('Users to notify:', usersToNotify);

  for (const user of usersToNotify) {
    try {
      const messageText = `Dear ${user.reg_username}, Your subscription for Kosh Dozen Diamonds is due on ${user.expiry_date}. Please renew it to continue enjoying our services. For assistance, contact us at contact@dozendiamonds.com. - Dozen Diamonds`;
      const mobile = user.reg_mobile; // Use user's actual mobile

      const smsResponse = await sendSMS(mobile, messageText);
      const paramsObj = new URLSearchParams(smsResponse);
      const smsGuid = paramsObj.get('guid');

      await dd_sms_notification.create({
        reg_id: user.reg_id,
        reg_mobile: user.reg_mobile,
        message_template: messageText,
        sms_guid: smsGuid
      });

      const data = {
        user: user.reg_username,
        email: user.reg_email,
        expiry_date: user.expiry_date,
        subscription_expiry_date: user.expiry_date
      };

      const emailSubject = "Subscription Expiry Notification";
      const selectedTemplate = "expirySubscription";

      const isEmailSent = await sendEmailToSubscribedUser(data, user.reg_email, emailSubject, selectedTemplate);
      console.log('Email sent status:', isEmailSent);
      await emailNotification.create({
        reg_id: user.reg_id,
        recipient_email: user.reg_email,
        subject: emailSubject,
        template_name: selectedTemplate,

      })

    } catch (error) {
      console.error('Error processing user notification:', error);
    }
  }
}

module.exports = {
  runSubscriptionExpiryNotification
};
