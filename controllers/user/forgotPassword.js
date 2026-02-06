const { Op } = require("sequelize");
const { dd_registrations } = require("../../util/associations.js");
const {
  currentTime,
  addTimeInUtc,
  subTimeInUtc,
} = require("../../helpers/moment");
const { optgenrator } = require("../../helpers/optGenrator");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const { emailService } = require("../../helpers/emailHelper");
const {
  successResponse,
  errorResponse,
  BadRequestError,
  NotFoundError,
  InternalServerError,
} = require("../errorhandler/responseHandler.js");
const { dd_sms_notification } = require("../../models/user/smsNotificationModel.js");
const { sendSmsWithStaticIpMsg91 } = require("../sms/smsService.js");
module.exports = {
  forgetPassword: async (req, res) => {
    try {
      let { email } = req.body;

      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      const emailRxforlst2Char = /\@[^.]{2,}\./;

      if (!emailRegex.test(email) || !emailRxforlst2Char.test(email)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Invalid email address",
            400,
            "Please enter a valid email address in the correct format."
          )
        );
      }

      let user = await dd_registrations.findOne({
        where: { reg_email: email },
      });

      if (!user) {
        return errorResponse(
          res,
          new NotFoundError(
            "User does not exist",
            404,
            "The user with the provided email address was not found."
          )
        );
      }

      let gOpt = await optgenrator();

      let resetPasswordOtp = crypto
        .createHash("sha256")
        .update(gOpt)
        .digest("hex");
      let passWordResetTokenExp = addTimeInUtc(currentTime()).add(5, "minute");
      let updatePassResetToken = await user.update(
        {
          reg_otp: resetPasswordOtp,
          reg_pass_reset_token_exp: passWordResetTokenExp,
        },
        { where: { reg_email: email } }
      );

      try {
        if (req.url == `/resendotp`) {
          // const attachments = [
          //   // {
          //   //   filename: "emailVerificationIcon.png",
          //   //   path: global.__basedir + "/assets/emailVerificationIcon.png",
          //   //   cid: "envelopeLogo@123",
          //   // },
          // ];
          const OTP_Part1 = gOpt.slice(0, 3);
          const OTP_Part2 = gOpt.slice(3, 6);
          const subjectForEmail = "Verify your Dozen Diamonds Account";
          emailService(email, "emailVerification", subjectForEmail, {
            user: user.dataValues.reg_username,
            email: email,
            OTP_Part1: OTP_Part1,
            OTP_Part2: OTP_Part2,
          });
          return res.status(200).send({
            status: true,
            message:
              "Verification email otp has been send to the user register email address",
            success: {
              description: "Password reset OTP has been sent successfully.",
              suggestion:
                "Please check your email and follow the instructions to reset your password.",
            },
          });
        }
        emailService(email, "forgetPassword", "Dozen Diamonds password reset", {
          user: user["reg_username"],
          email: email,
          OTP: gOpt,
        });
        return res.status(200).send({
          status: true,
          message: "password reset otp send to user email",
          success: {
            description: "Password reset OTP has been sent successfully.",
            suggestion:
              "Please check your email and follow the instructions to reset your password.",
          },
        });
      } catch (err) {
        updatePassResetToken.dataValues.reg_pass_reset_token = undefined;
        updatePassResetToken.dataValues.reg_pass_reset_token_exp = undefined;
        updatePassResetToken.dataValues.reg_otp = undefined;

        return errorResponse(
          res,
          new InternalServerError(
            "Internal Server Error",
            500,
            "An unexpected error occurred while sending the email."
          )
        );
      }
    } catch (err) {
      return errorResponse(
        res,
        new InternalServerError(
          "Internal Server Error",
          500,
          "An error occurred on the server."
        )
      );
    }
  },

  resetPassword: async (req, res) => {
    try {
      let passWord = req.body.newPassword;

      const passRegex =
        /^(?=.*[A-Za-z])(?=.*\d)(?=.*[A-Z])(?=.*[!@#$%^&*()\-_=+{};:,<.>]).{8,}$/;
      const passRegexLwChar = /^(?=.*[a-z])/;
      const passRegexUpChar = /^(?=.*[A-Z])/;
      const passRegexDiChar = /^(?=.*\d)/;
      const passRegexSpChar = /^(?=.*[!@#$%^&*()\-_=+{};:,<.>])/;
      const passRegexLgChar = /^[A-Za-z\d@$!%*?&].{7,}/;

      if (!passRegexLgChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password must be minimum 8 characters long.",
            400
          ),
          req.url
        );
      }
      if (!passRegexLwChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password must contain at least one lowercase letter.",
            400
          ),
          req.url
        );
      }
      if (!passRegexUpChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password must contain at least one uppercase letter.",
            400
          ),
          req.url
        );
      }
      if (!passRegexDiChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password must contain at least one number.",
            400
          ),
          req.url
        );
      }
      if (!passRegexSpChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password must contain at least one special character.",
            400
          ),
          req.url
        );
      }

      const resetOtp = req.params.token;
      let token = crypto.createHash("sha256").update(resetOtp).digest("hex");

      let user = await dd_registrations.findOne({
        where: {
          reg_otp: token,
          reg_pass_reset_token_exp: { [Op.gt]: currentTime() },
        },
      });
      if (!user) {
        return errorResponse(
          res,
          new NotFoundError("Invalid OTP or OTP has expired.", 404),
          req.url
        );
      }

      if (req.body.newPassword != req.body.confirmPassword) {
        return errorResponse(
          res,
          new BadRequestError("Password mismatch.", 400),
          req.url
        );
      }

      let isOptExpired =
        new Date(
          subTimeInUtc(user.dataValues.reg_pass_reset_token_exp)
        ).getTime() < new Date(currentTime()).getTime();

      if (isOptExpired) {
        return errorResponse(
          res,
          new BadRequestError("OTP expired. Please request a new one.", 400),
          req.url
        );
      }

      const concatenatedPassword = passWord + user.reg_id;

      const encryptPassword = await bcrypt.hash(concatenatedPassword, 10);

      let configPassword = await user.update(
        { reg_password: encryptPassword },
        { where: { req_email: user.dataValues.reg_email } }
      );

      return successResponse(res, 200, "Password reset successful.", req.url);
    } catch (err) {
      return errorResponse(
        res,
        new InternalServerError("Internal Server Error.", 500),
        req.url
      );
    }
  },

  optForResetPassword: async (req, res) => {
    try {
      const resetOtp = req.body.otp;
      let token = crypto.createHash("sha256").update(resetOtp).digest("hex");

      let user = await dd_registrations.findOne({
        where: {
          reg_otp: token,
          reg_pass_reset_token_exp: { [Op.gt]: currentTime() },
        },
      });

      if (!user) {
        return errorResponse(
          res,
          new NotFoundError(
            "Invalid OTP",
            404,
            "The provided OTP is invalid or has expired."
          ),
          req.url
        );
      }

      let isOptExpired =
        new Date(
          subTimeInUtc(user.dataValues.reg_pass_reset_token_exp)
        ).getTime() < new Date(currentTime()).getTime();

      if (isOptExpired) {
        return errorResponse(
          res,
          new BadRequestError(
            "OTP expired",
            400,
            "The OTP has expired. Please request a new OTP and try again."
          ),
          req.url
        );
      }
      return successResponse(res, 200, "The OTP has been verified");
    } catch (err) {
      return errorResponse(
        res,
        new InternalServerError(
          "Internal Server Error",
          500,
          "An unexpected error occurred on the server."
        ),
        req.url
      );
    }
  },
  resetPasswordNew: async (req, res) => {
    try {
      const resetOtp = req.body.otp;
      let token = crypto.createHash("sha256").update(resetOtp).digest("hex");

      let user = await dd_registrations.findOne({
        where: {
          reg_otp: token,
          reg_pass_reset_token_exp: { [Op.gt]: currentTime() },
        },
      });

      if (!user) {
        return errorResponse(
          res,
          new NotFoundError(
            "Invalid OTP",
            404,
            "The provided OTP is invalid or has expired."
          ),
          req.url
        );
      }
      let passWord = req.body.new_password;
      const passRegex =
        /^(?=.*[A-Za-z])(?=.*\d)(?=.*[A-Z])(?=.*[!@#$%^&*()\-_=+{};:,<.>]).{8,}$/;
      const passRegexLwChar = /^(?=.*[a-z])/;
      const passRegexUpChar = /^(?=.*[A-Z])/;
      const passRegexDiChar = /^(?=.*\d)/;
      const passRegexSpChar = /^(?=.*[!@#$%^&*()\-_=+{};:,<.>])/;
      const passRegexLgChar = /^[A-Za-z\d@$!%*?&].{7,}/;

      if (!passRegexLgChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password Validation Failed",
            400,
            "Password must contain at least 8 characters long."
          ),
          req.url
        );
      }
      if (!passRegexLwChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password Validation Failed",
            400,
            "Please include at least one lowercase letter in the password."
          ),
          req.url
        );
      }
      if (!passRegexUpChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password Validation Failed",
            400,
            "Please include at least one UpperCase letter in the password."
          ),
          req.url
        );
      }
      if (!passRegexDiChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password Validation Failed",
            400,
            "Please include at least one number in the password."
          ),
          req.url
        );
      }
      if (!passRegexSpChar.test(passWord)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password Validation Failed",
            400,
            "Please include at least one special character in the password."
          ),
          req.url
        );
      }

      if (req.body.new_password != req.body.confirm_password) {
        return errorResponse(
          res,
          new BadRequestError(
            "Password Mismatch",
            400,
            "The new password and confirm password do not match."
          ),
          req.url
        );
      }
      let encryptPassword = "";
      const canBeUsedWithConcatenationLogic = user.reg_id >= 5150;
      if (canBeUsedWithConcatenationLogic) {
        console.log("here it is ", passWord);
        const concatenatedPassword = passWord + user.reg_id;
        encryptPassword = await bcrypt.hash(concatenatedPassword, 10);
      } else {
        console.log("here it is in the else", passWord);
        encryptPassword = await bcrypt.hash(passWord, 10);
      }

      let configPassword = await user.update(
        { reg_password: encryptPassword },
        { where: { req_email: user.dataValues.reg_email } }
      );
      return successResponse(res, 200, "Password reset successful", {
        description: "Password reset successful",
        suggestion:
          "The password has been reset successfully. You can now log in with your new password.",
      });
    } catch (err) {
      return errorResponse(
        res,
        new InternalServerError(
          "Internal Server Error",
          500,
          "An unexpected error occurred on the server."
        ),
        req.url
      );
    }
  },

  emailV: async (email, res) => {
    let user = await dd_registrations.findOne({ where: { reg_email: email } });

    if (!user) {
      return res.status(400).send({
        status: false,
        message: "User does not exist",
        error: {
          description:
            "The user with the provided email address does not exist.",
          suggestion:
            "Please verify the email address or register for an account.",
        },
      });
    }

    //2 for now genrate otp
    let gOpt = await optgenrator();

    let resetPasswordOtp = crypto
      .createHash("sha256")
      .update(gOpt)
      .digest("hex");
    // console.log(resetPasswordOtp)
    let passWordResetTokenExp = addTimeInUtc(currentTime()).add(5, "minute");
    // console.log(gOpt)
    let updatePassResetToken = await user.update(
      {
        reg_otp: resetPasswordOtp,
        reg_pass_reset_token_exp: passWordResetTokenExp,
      },
      { where: { reg_email: email } }
    );

    // 3 nodemailer
    // let resetUrl= `${req.protocol}://${req.get("host")}/user/resetpassword/${resetToken}`
    let message = `We have recieved password reset request please use below reset Otp \n \n ${gOpt}`;

    try {
      // const attachments = [
      //   {
      //     filename: "emailVerificationIcon.png",
      //     path: global.__basedir + "/assets/emailVerificationIcon.png",
      //     cid: "envelopeLogo@123",
      //   },
      // ];
      emailService(
        email,
        "emailVerification",
        "test verify",
        { user: user.dataValues.reg_username, email: email, OTP: gOpt },
        attachments
      );
      return res.status(200).send({
        status: true,
        message:
          "Verification email OTP has been sent to the user's registered email address",
        success: {
          description: "Email verification OTP has been sent successfully.",
          suggestion:
            "Please check your email and follow the instructions to verify your account.",
        },
      });
    } catch (err) {
      updatePassResetToken.dataValues.reg_pass_reset_token = undefined;
      updatePassResetToken.dataValues.reg_pass_reset_token_exp = undefined;
      updatePassResetToken.dataValues.reg_otp = undefined;

      // return res.status(500).send({ status: false, msg: "server error ", err: err.message })
      return res.status(500).send({
        status: false,
        message: "Server error",
        error: {
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },

  emailVerify: async (req, res) => {
    try {
      const verifyOtp = req.params.token;
      let token = crypto.createHash("sha256").update(verifyOtp).digest("hex");

      let user = await dd_registrations.findOne({
        where: {
          reg_otp: token,
          reg_pass_reset_token_exp: { [Op.gt]: currentTime() },
        },
        raw: true,
      });
      if (!user) {
        return errorResponse(
          res,
          new NotFoundError(
            "Invalid OTP",
            404,
            "The provided OTP is invalid or has expired."
          ),
          req.url
        );
      }

      let isOtpExpired =
        new Date(subTimeInUtc(user.reg_pass_reset_token_exp)).getTime() <
        new Date(currentTime()).getTime();

      if (isOtpExpired) {
        return errorResponse(
          res,
          new BadRequestError(
            "OTP expired",
            400,
            "The OTP has expired. Please request a new OTP."
          ),
          req.url
        );
      }

      let result = await dd_registrations.update(
        { reg_email_verify: true },
        { where: { reg_email: user.reg_email } }
      );

      return successResponse(res, 200, "Email successfully verified",
        user,
      );
    } catch (err) {
      return errorResponse(
        res,
        new InternalServerError(
          err.message,
          500,
          "An unexpected error occurred on the server."
        ),
        req.url
      );
    }
  },


  smsV: async (req, res) => {
    try {
      const appCode = req.body.app_signature;
      const { id } = req.params
      let user = await dd_registrations.findOne({ where: { reg_id: id }, raw: true });

      if (!user) {
        return res.status(400).send({
          status: false,
          message: "User does not exist",
          error: {
            description: "The user with the provided phone number does not exist.",
            suggestion: "Please verify the phone number or register for an account.",
          },
        });
      }

      let gOpt = await optgenrator();

      let resetPasswordOtp = crypto
        .createHash("sha256")
        .update(gOpt)
        .digest("hex");

      console.log(resetPasswordOtp)
      let passWordResetTokenExp = addTimeInUtc(currentTime()).add(10, "minute");

      console.log("gOpt", gOpt, passWordResetTokenExp)

      // make sure we need to create another column to store smsToken.

      await dd_registrations.update(

        {
          reg_sms_otp: resetPasswordOtp,
          reg_sms_otp_exp: passWordResetTokenExp,
        },
        { where: { reg_mobile: user?.reg_mobile } }

      );

      const messsageText = appCode
        ? `Thank you for Registering on Dozen Diamonds. Use the OTP below to complete your verification: ${gOpt} (valid for 10 mins). Do not share it. - Dozen Diamonds. ${appCode}`
        : `Thank you for Registering on Dozen Diamonds. Use the OTP below to complete your verification: ${gOpt} (valid for 10 mins). Do not share it.Team, Dozen Diamonds`;

      const smsResponse = await sendSmsWithStaticIpMsg91(user?.reg_mobile, gOpt);

      console.log("SMS Response:", smsResponse);
      // const paramsObj = new URLSearchParams(smsResponse);
      const smsGuid = smsResponse.message;

      await dd_sms_notification.create({
        reg_id: user.reg_id,
        reg_mobile: user.reg_mobile,
        message_template: messsageText,
        sms_guid: smsGuid
      });

      return res.status(200).send({
        status: true,
        message: "Verification SMS OTP has been sent to the user's registered phone number",
        success: {
          description: "SMS verification OTP has been sent successfully.",
          suggestion: "Please check your SMS and enter the OTP to verify your account.",
        },
      });
    } catch (err) {


      return res.status(500).send({
        status: false,
        message: "Server error",
        error: {
          description: "An unexpected error occurred on the server.",
          suggestion: "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },

  smsVerify: async (req, res) => {
    try {

      const { id } = req.params
      const { otp } = req.body
      console.log("id", id, otp)
      let token = crypto.createHash("sha256").update(otp).digest("hex");

      //  console.log("token",token)
      let user = await dd_registrations.findOne({
        where: {
          reg_sms_otp: token,
          reg_sms_otp_exp: { [Op.gt]: currentTime() },
          reg_id: id

        },
        raw: true,
      });
      // console.log("user",user)
      if (!user) {
        return errorResponse(
          res,
          new NotFoundError(
            "Invalid OTP",
            404,
            "The provided OTP is invalid or has expired."
          ),
          req.url
        );
      }

      let isSmsOtpExpired =
        new Date(subTimeInUtc(user.reg_sms_otp_exp)).getTime() <
        new Date(currentTime()).getTime();
      console.log("isSmsOtpExpired", isSmsOtpExpired)
      if (isSmsOtpExpired) {
        return errorResponse(
          res,
          new BadRequestError(
            "OTP expired",
            400,
            "The OTP has expired. Please request a new OTP."
          ),
          req.url
        );
      }

      let result = await dd_registrations.update(
        { reg_sms_verify: true },
        { where: { reg_mobile: user.reg_mobile } }
      );

      return successResponse(res, 200, "Phone successfully verified", {
        user
      });
    } catch (err) {
      return errorResponse(
        res,
        new InternalServerError(
          err.message,
          500,
          "An unexpected error occurred on the server."
        ),
        req.url
      );
    }
  },
  accountDelete: async (req, res) => {
    try {
      const userID = req.params.id;

      let user = await dd_registrations.findOne({
        where: {
          reg_id: userID,
        },
        raw: true,
      });
      if (!user) {
        return errorResponse(
          res,
          new NotFoundError(
            "User doesn't exist",
            404,
            "The requested user was not found in the database. Please double-check the user ID and try again."
          ),
          req.url
        );
      }

      let result = await dd_registrations.update(
        { account_deleted: true },
        { where: { reg_id: userID } }
      );

      return successResponse(res, 200, "Account successfully deleted", {
        description: "The account has been deleted successfully.",
        suggestion: "You will not be able to access your account anymore.",
        data: user,
      });
    } catch (err) {
      return errorResponse(
        res,
        new InternalServerError(
          err.message,
          500,
          "An unexpected error occurred on the server."
        ),
        req.url
      );
    }
  },
};
