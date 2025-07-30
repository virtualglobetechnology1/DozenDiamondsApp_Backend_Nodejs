// const { verifyWebUserEmail } = require("../controllers/web/webUserController"); // this not been used in this file 
const { Op } = require("sequelize");
// const cron = require("node-cron");
// const { dd_registrations } = require("../models/user/userModel");
const nodemailer = require("../controllers/nodemailer");
const jwt = require("jsonwebtoken");
const { dd_registrations } = require("../util/associations");
const { dd_stock } = require("../models/stock/stockModel");
const moment = require("moment");
const { HOLIDAYS_2025 } = require("../controllers/brokerApis/angelOneApis/angelOneApiConstant");
const node_cron = require("node-cron");
const { getLatestStockPrice } = require("../controllers/stock/stockMethods");

const convertToTimeZone = (date, timeZone) => {
  const localDate = new Date(date.toLocaleString("en-US", { timeZone }));
  return localDate;
};
module.exports = {
  cronScheduler: async (req, res) => {
    try {
      let data = {};
      const timezone = "Asia/Kolkata"; // Set your timezone
      let currentTime = convertToTimeZone(new Date(), timezone);

      // currentTime.setHours(currentTime.getHours() + 96);

      const twentyFourHoursAgo = new Date(currentTime - 24 * 60 * 60 * 1000);
      const fortyEightHoursAgo = new Date(currentTime - 48 * 60 * 60 * 1000);
      const seventyTwoHoursAgo = new Date(currentTime - 72 * 60 * 60 * 1000);
      const nintySixHoursAgo = new Date(currentTime - 96 * 60 * 60 * 1000);

      console.log("fortyEightHoursAgo", fortyEightHoursAgo);
      console.log("seventyTwoHoursAgo", seventyTwoHoursAgo);
      console.log("nintySixHoursAgo", nintySixHoursAgo);

      const notVerifiedEmaile48HoursAgo = await dd_registrations.findAll({
        attributes: [
          "reg_id",
          "reg_email",
          "reg_username",
          "email_verify_count",
          "reg_datetime",
        ],
        where: {
          reg_email_verify: false,
          email_verify_count: 1,
          reg_datetime: {
            [Op.between]: [fortyEightHoursAgo, twentyFourHoursAgo],
          },
        },
        raw: true,
      });
      const notVerifiedEmaile72HoursAgo = await dd_registrations.findAll({
        attributes: [
          "reg_id",
          "reg_email",
          "reg_username",
          "email_verify_count",
          "reg_datetime",
        ],
        where: {
          reg_email_verify: false,
          email_verify_count: 2,
          reg_datetime: {
            [Op.between]: [seventyTwoHoursAgo, fortyEightHoursAgo],
          },
        },
        raw: true,
      });
      const notVerifiedEmaile96HoursAgo = await dd_registrations.findAll({
        attributes: [
          "reg_id",
          "reg_email",
          "reg_username",
          "email_verify_count",
          "reg_datetime",
        ],
        where: {
          reg_email_verify: false,
          email_verify_count: 3,
          reg_datetime: {
            [Op.between]: [nintySixHoursAgo, seventyTwoHoursAgo],
          },
        },
        raw: true,
      });

      console.log(
        "notVerifiedEmaileBtw24-48HoursAgo==>",
        notVerifiedEmaile48HoursAgo
      );
      console.log(
        "notVerifiedEmaileBtw48-72HoursAgo==>",
        notVerifiedEmaile72HoursAgo
      );
      console.log(
        "notVerifiedEmaileBtw72-96HoursAgo==>",
        notVerifiedEmaile96HoursAgo
      );

      for (let i = 0; i < notVerifiedEmaile48HoursAgo.length; i++) {
        const otherAttachments = [];
        let data = {};
        let emailSubject = "Verify Your Email Address to Activate Your Account";
        let selectedTemplate = "webEmailVerification";

        // let fileName = `${userDetails.reg_username}-Profit-vs-Price`
        // await nodemailer.nodemailer(data, emailSubject, userData, fileName, selectedTemplate, otherAttachments)
        data.email = notVerifiedEmaile48HoursAgo[i].reg_email;
        data.user = notVerifiedEmaile48HoursAgo[i].reg_username;
        const userId = `${notVerifiedEmaile48HoursAgo[i].reg_id}`; // Replace with the actual user ID
        // const resetToken = generateResetToken(userId);
        let payload = {
          reg_id: notVerifiedEmaile48HoursAgo[i].reg_id,
          reg_email: notVerifiedEmaile48HoursAgo[i].reg_email,
        };
        const secretKey =
          "5+5`3LaZLjE[>nBq10tLcZ-{?/HlG]:uJZZ[A@LJZ/q+BcG^bBMtA(POv!}l2IohUBB/,%tNMep=B5]6GMLi:uJ}Bpm89`/FRlPG)Q8;K)~`:gI+I?";
        const token = jwt.sign(payload, secretKey, { expiresIn: 60 * 5 });

        //   const timestamp = moment().add(300, "seconds").valueOf();
        const timestamp = new Date().getTime() + 300000;
        console.log("timestamp-->", timestamp);
        const resetLink = `https://dozendiamonds.com/Home/Verify_email?token=${token}`;
        // const resetLink = `http://localhost/DozenDiamond/Home/Verify_email?token=${token}`;
        data.message = `We received a request to verify your email address for your account. If you did not make this request, please ignore this email. To complete the email verification process, please click on the following link:`;
        data.resetLink = resetLink;
        // console.log('Reset Link:', resetLink);an
        nodemailer.nodemailerForForgetPass(
          data,
          emailSubject,
          selectedTemplate
        );

        await dd_registrations.update(
          { web_token: token, email_verify_count: 2 },
          { where: { reg_email: notVerifiedEmaile48HoursAgo[i].reg_email } }
        );
      }

      for (let i = 0; i < notVerifiedEmaile72HoursAgo.length; i++) {
        const otherAttachments = [];
        let data = {};
        let emailSubject = "Verify Your Email Address to Activate Your Account";
        let selectedTemplate = "webEmailVerification";

        // let fileName = `${userDetails.reg_username}-Profit-vs-Price`
        // await nodemailer.nodemailer(data, emailSubject, userData, fileName, selectedTemplate, otherAttachments)
        data.email = notVerifiedEmaile72HoursAgo[i].reg_email;
        data.user = notVerifiedEmaile72HoursAgo[i].reg_username;
        const userId = `${notVerifiedEmaile72HoursAgo[i].reg_id}`; // Replace with the actual user ID
        // const resetToken = generateResetToken(userId);
        let payload = {
          reg_id: notVerifiedEmaile72HoursAgo[i].reg_id,
          reg_email: notVerifiedEmaile72HoursAgo[i].reg_email,
        };
        const secretKey =
          "5+5`3LaZLjE[>nBq10tLcZ-{?/HlG]:uJZZ[A@LJZ/q+BcG^bBMtA(POv!}l2IohUBB/,%tNMep=B5]6GMLi:uJ}Bpm89`/FRlPG)Q8;K)~`:gI+I?";
        const token = jwt.sign(payload, secretKey, { expiresIn: 60 * 5 });

        //   const timestamp = moment().add(300, "seconds").valueOf();
        const timestamp = new Date().getTime() + 300000;
        console.log("timestamp-->", timestamp);
        const resetLink = `https://dozendiamonds.com/Home/Verify_email?token=${token}`;
        // const resetLink = `http://localhost/DozenDiamond/Home/Verify_email?token=${token}`;
        data.message = `We received a request to verify your email address for your account. If you did not make this request, please ignore this email. To complete the email verification process, please click on the following link:`;
        data.resetLink = resetLink;
        // console.log('Reset Link:', resetLink);an
        nodemailer.nodemailerForForgetPass(
          data,
          emailSubject,
          selectedTemplate
        );

        await dd_registrations.update(
          { web_token: token, email_verify_count: 3 },
          { where: { reg_email: notVerifiedEmaile72HoursAgo[i].reg_email } }
        );
      }
      for (let i = 0; i < notVerifiedEmaile96HoursAgo.length; i++) {
        const otherAttachments = [];
        let data = {};
        let emailSubject = "Verify Your Email Address to Activate Your Account";
        let selectedTemplate = "webEmailVerification";

        // let fileName = `${userDetails.reg_username}-Profit-vs-Price`
        // await nodemailer.nodemailer(data, emailSubject, userData, fileName, selectedTemplate, otherAttachments)
        data.email = notVerifiedEmaile96HoursAgo[i].reg_email;
        data.user = notVerifiedEmaile96HoursAgo[i].reg_username;
        const userId = `${notVerifiedEmaile96HoursAgo[i].reg_id}`; // Replace with the actual user ID
        // const resetToken = generateResetToken(userId);
        let payload = {
          reg_id: notVerifiedEmaile96HoursAgo[i].reg_id,
          reg_email: notVerifiedEmaile96HoursAgo[i].reg_email,
        };
        const secretKey =
          "5+5`3LaZLjE[>nBq10tLcZ-{?/HlG]:uJZZ[A@LJZ/q+BcG^bBMtA(POv!}l2IohUBB/,%tNMep=B5]6GMLi:uJ}Bpm89`/FRlPG)Q8;K)~`:gI+I?";
        const token = jwt.sign(payload, secretKey, { expiresIn: 60 * 5 });

        //   const timestamp = moment().add(300, "seconds").valueOf();
        const timestamp = new Date().getTime() + 300000;
        console.log("timestamp-->", timestamp);
        const resetLink = `https://dozendiamonds.com/Home/Verify_email?token=${token}`;
        // const resetLink = `http://localhost/DozenDiamond/Home/Verify_email?token=${token}`;
        data.message = `We received a request to verify your email address for your account. If you did not make this request, please ignore this email. To complete the email verification process, please click on the following link:`;
        data.resetLink = resetLink;
        // console.log('Reset Link:', resetLink);an
        nodemailer.nodemailerForForgetPass(
          data,
          emailSubject,
          selectedTemplate
        );

        await dd_registrations.update(
          { web_token: token, email_verify_count: 4 },
          { where: { reg_email: notVerifiedEmaile96HoursAgo[i].reg_email } }
        );
      }
    } catch (err) {
      console.log(err);
      console.log(err.message);
    }
  },

  cronSchedulerToUpdatePreviousClosePriceOfTicker: async () => {
    try {
      console.log("In cron scheduler: cronSchedulerToUpdatePreviousClosePriceOfTicker");

      node_cron.schedule(
        "00 8 * * *",  // Runs every day at 8:00 AM IST
        async () => {

          const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD").toString();
          const todaySplitFormat = today.split('-');
          const formattedTodayDate = `${todaySplitFormat[2]}-${todaySplitFormat[1]}-${todaySplitFormat[0]}`; // dd-mm-yyyy

          if (!HOLIDAYS_2025[formattedTodayDate] && moment(today).day() !== 0 && moment(today).day() !== 6) {
            // current day is not holiday
            const stockList = await dd_stock.findAll({ attributes: ["ticker_id", "dd_stock_id", "stock_security_code", "ticker_price", "previous_close", "ticker_name", "ticker_exchange"] });

            for (const stock of stockList) {
              const tickerDetails = { tickerId: stock.ticker_id, ticker: stock.ticker_name, exchange: stock.ticker_exchange }
              const latestPrice = await getLatestStockPrice(tickerDetails);
              const updateObj = { previous_close: latestPrice ?? stock.ticker_price };
              await dd_stock.update(updateObj, { where: { dd_stock_id: stock.dd_stock_id } });
            }
          }

        },
        { timezone: "Asia/Kolkata" }
      );
    } catch (err) {
      console.log("err in cronSchedulerToUpdatePreviousClosePriceOfTicker", err);
      console.log(err.message);
    }
  },
};

// cron.schedule("0 0 */1 * *", () => {
//   console.log("Running cron job to send emails...");
//   cronScheduler();
// });
