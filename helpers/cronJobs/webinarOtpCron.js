const cron = require('node-cron');
const { dd_sub_brokers } = require('../../models/subBrokers/dd_sub_brokers');
const { sequelizeInstance } = require('../../util/database');

const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

const startWebinarOtpCron = () => {
  cron.schedule('0 6 * * 5', async () => {
    const otp = "DD" + String(generateOtp());
    
    try {
      await sequelizeInstance.transaction(async (t) => {
        await dd_sub_brokers.update({
          webinar_otp: otp
        }, {
          where: {},
          transaction: t
        })
      })
      console.log("Webinar OTPs updated to:", otp);
    } catch (error) {
      console.error("Error updating webinar OTPs:", error);
    }
  }, {
    timezone: "Asia/Kolkata"
  })
}

module.exports = {
  startWebinarOtpCron
}
// 0 8 * * 5