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
} = require("../errorhandler/responseHandler.js");
module.exports = {
  forgetPassword: async (req, res) => {
    //1 email
    logger.info({
      message: "Discontinued forgot password version access attempt",
      ip: req.ip,
      email: req.body?.email,
      userAgent: req.headers["user-agent"],
      timestamp: new Date().toISOString(),
    });
    return res.status(400).json({
      status: false,
      error: {
        description: "This version has been discontinued",
        suggestion: "please install the latest version of the app.",
      },
      message:
        "This version has been discontinued, please install the latest version of the app",
    });
    let data = req.body;
    const userId = parseInt(req.params.id);

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const emailRxforlst2Char = /\@[^.]{2,}\./;

    if (!emailRegex.test(data.email)) {
      return res.status(400).send({
        status: false,
        message: "Invalid email address",
        error: {
          description: "Please enter a valid email address.",
          suggestion:
            "Ensure the email address follows the standard format (e.g., user@example.com).",
        },
      });
    }
    if (!emailRxforlst2Char.test(data.email)) {
      return res.status(400).send({
        status: false,
        message: "Invalid email address",
        error: {
          description: "Please enter a valid email address.",
          suggestion:
            "Ensure the email address follows the standard format (e.g., user@example.com).",
        },
      });
    }

    let user = await dd_registrations.findOne({
      where: { reg_email: data.email },
    });

    if (!user) {
      return res.status(400).send({
        status: false,
        message: "User does not exist",
        error: {
          description:
            "The user with the provided email address was not found.",
          suggestion:
            "Please verify the email address or register for an account.",
        },
      });
    }
    //2 genrate simple reset token

    //     const resetToken = crypto.randomBytes(32).toString("hex")

    //     let passWordResetToken = crypto.createHash("sha256").update(resetToken).digest("hex")
    //     let passWordResetTokenExp = addTimeInUtc(currentTime()).add(10, 'minute')

    //  let updatePassResetToken= await user.update({reg_pass_reset_token:passWordResetToken,reg_pass_reset_token_exp:passWordResetTokenExp},{where: {reg_email : data.email}})

    // console.log(resetToken)
    // // console.log(user)
    // console.log(passWordResetToken)
    // console.log(passWordResetToken1)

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
      { where: { reg_email: data.email } }
    );

    // 3 nodemailer

    // let resetUrl= `${req.protocol}://${req.get("host")}/user/resetpassword/${resetToken}`
    let message = `We have recieved password reset request please use below reset Otp \n \n ${gOpt}`;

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
        emailService(data.email, "emailVerification", subjectForEmail, {
          user: user.dataValues.reg_username,
          email: data.email,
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
      emailService(
        data.email,
        "forgetPassword",
        "Dozen Diamonds password reset",
        { user: user["reg_username"], email: data.email, OTP: gOpt }
      );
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

      return res.status(500).send({
        status: false,
        message: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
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
        return res.status(400).send({
          status: false,
          message: "Password must be minimum 8 characters long",
          error: {
            description:
              "Password does not meet the minimum length requirement.",
            suggestion: "Please enter a password with at least 8 characters.",
          },
        });
      }
      if (!passRegexLwChar.test(passWord)) {
        return res.status(400).send({
          status: false,
          message: "Password must contain at least one lowercase letter",
          error: {
            description: "Password does not contain a lowercase letter.",
            suggestion:
              "Please include at least one lowercase letter in the password.",
          },
        });
      }
      if (!passRegexUpChar.test(passWord)) {
        return res.status(400).send({
          status: false,
          message: "Password must contain at least one uppercase letter",
          error: {
            description: "Password does not contain an uppercase letter.",
            suggestion:
              "Please include at least one uppercase letter in the password.",
          },
        });
      }
      if (!passRegexDiChar.test(passWord)) {
        return res.status(400).send({
          status: false,
          message: "Password must contain at least one number",
          error: {
            description: "Password does not contain a number.",
            suggestion: "Please include at least one number in the password.",
          },
        });
      }
      if (!passRegexSpChar.test(passWord)) {
        return res.status(400).send({
          status: false,
          message: "Password must contain at least one special character",
          error: {
            description: "Password does not contain a special character.",
            suggestion:
              "Please include at least one special character in the password.",
          },
        });
      }

      // if (!passRegex.test(passWord)) {
      //     return res.status(400).send({msg:`The password must contain at least one alphabetical character,at least one digit,at least one uppercase character, at least one special character,at least 8 characters long.` ,status:false})
      // }

      const resetOtp = req.params.token;
      let token = crypto.createHash("sha256").update(resetOtp).digest("hex");

      // console.log(token)

      let user = await dd_registrations.findOne({
        where: {
          reg_otp: token,
          reg_pass_reset_token_exp: { [Op.gt]: currentTime() },
        },
      });
      // let user = await dd_registrations.findOne({ where: { [Op.and]: [{ reg_otp: token }, { reg_pass_reset_token_exp: {[Op.gt]:currentTime()}}]}})
      if (!user) {
        return res.status(400).send({
          status: false,
          message: "Invalid OTP",
          error: {
            description: "The provided OTP is invalid or has expired.",
            suggestion: "Please request a new OTP and try again.",
          },
        });
      }

      if (req.body.newPassword != req.body.confirmPassword) {
        return res.status(400).send({
          status: false,
          message: "Password mismatch",
          error: {
            description: "The new password and confirm password do not match.",
            suggestion: "Please ensure that both passwords are identical.",
          },
        });
      }
      // let isOptExpired =  (new Date(user.dataValues.reg_pass_reset_token_exp).getTime())< (new Date(currentTime()).getTime())
      // console.log((new Date(currentTime()).getTime()))
      // console.log(new Date(user.dataValues.reg_pass_reset_token_exp).getTime())
      // console.log(isOptExpired)
      // console.log(currentTime())

      // let a=new Date(subTimeInUtc(user.dataValues.reg_pass_reset_token_exp)).getTime()
      // let b = new Date( currentTime()).getTime()

      let isOptExpired =
        new Date(
          subTimeInUtc(user.dataValues.reg_pass_reset_token_exp)
        ).getTime() < new Date(currentTime()).getTime();

      if (isOptExpired) {
        return res.status(400).send({
          status: false,
          message: "OTP expired",
          error: {
            description: "The OTP has expired.",
            suggestion: "Please request a new OTP and try again.",
          },
        });
      }
      // console.log(user)
      const concatenatedPassword = passWord + user.reg_id;

      const encryptPassword = await bcrypt.hash(concatenatedPassword, 10);

      let configPassword = await user.update(
        { reg_password: encryptPassword },
        { where: { req_email: user.dataValues.reg_email } }
      );

      return res.status(200).send({
        status: true,
        message: "Password reset successful",
        success: {
          description: "The password has been reset successfully.",
          suggestion: "You can now login with your new password.",
        },
      });
    } catch (err) {
      return res.status(500).send({
        status: false,
        message: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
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
        return res.status(400).send({
          status: false,
          message: "Invalid OTP",
          error: {
            description: "The provided OTP is invalid or has expired.",
            suggestion: "Please request a new OTP and try again.",
          },
        });
      }

      let isOptExpired =
        new Date(
          subTimeInUtc(user.dataValues.reg_pass_reset_token_exp)
        ).getTime() < new Date(currentTime()).getTime();

      if (isOptExpired) {
        return res.status(400).send({
          status: false,
          message: "OTP expired",
          error: {
            description: "The OTP has expired.",
            suggestion: "Please request a new OTP and try again.",
          },
        });
      }
      return successResponse(res, 200, "The OTP has been verified");
    } catch (err) {
      return errorResponse(res, 500, "Internal Server Error", {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
        error: `${err.message}`,
      });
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
        return res.status(400).send({
          status: false,
          message: "Invalid OTP",
          error: {
            description: "The provided OTP is invalid or has expired.",
            suggestion: "Please request a new OTP and try again.",
          },
        });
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
        return res.status(400).send({
          status: false,
          message: "Password must be minimum 8 characters long",
          error: {
            description:
              "Password does not meet the minimum length requirement.",
            suggestion: "Please enter a password with at least 8 characters.",
          },
        });
      }
      if (!passRegexLwChar.test(passWord)) {
        return res.status(400).send({
          status: false,
          message: "Password must contain at least one lowercase letter",
          error: {
            description: "Password does not contain a lowercase letter.",
            suggestion:
              "Please include at least one lowercase letter in the password.",
          },
        });
      }
      if (!passRegexUpChar.test(passWord)) {
        return res.status(400).send({
          status: false,
          message: "Password must contain at least one uppercase letter",
          error: {
            description: "Password does not contain an uppercase letter.",
            suggestion:
              "Please include at least one uppercase letter in the password.",
          },
        });
      }
      if (!passRegexDiChar.test(passWord)) {
        return res.status(400).send({
          status: false,
          message: "Password must contain at least one number",
          error: {
            description: "Password does not contain a number.",
            suggestion: "Please include at least one number in the password.",
          },
        });
      }
      if (!passRegexSpChar.test(passWord)) {
        return res.status(400).send({
          status: false,
          message: "Password must contain at least one special character",
          error: {
            description: "Password does not contain a special character.",
            suggestion:
              "Please include at least one special character in the password.",
          },
        });
      }

      if (req.body.new_password != req.body.confirm_password) {
        return res.status(400).send({
          status: false,
          message: "Password mismatch",
          error: {
            description: "The new password and confirm password do not match.",
            suggestion: "Please ensure that both passwords are identical.",
          },
        });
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

      return res.status(200).send({
        status: true,
        message: "Password reset successful",
        success: {
          description: "The password has been reset successfully.",
          suggestion: "You can now login with your new password.",
        },
      });
    } catch (err) {
      return res.status(500).send({
        status: false,
        message: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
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

      // console.log(token)

      let user = await dd_registrations.findOne({
        where: {
          reg_otp: token,
          reg_pass_reset_token_exp: { [Op.gt]: currentTime() },
        },
        raw: true,
      });
      // let user = await dd_registrations.findOne({ where: { [Op.and]: [{ reg_otp: token }, { reg_pass_reset_token_exp: {[Op.gt]:currentTime()}}]}})
      if (!user) {
        return res.status(400).send({
          status: false,
          message: "Invalid OTP",
          error: {
            description: "The provided OTP is invalid or has expired.",
            suggestion: "Please request a new OTP and try again.",
          },
        });
      }

      let isOptExpired =
        new Date(subTimeInUtc(user.reg_pass_reset_token_exp)).getTime() <
        new Date(currentTime()).getTime();

      if (isOptExpired) {
        return res.status(400).send({
          status: false,
          message: "OTP expired",
          error: {
            description: "The OTP has expired.",
            suggestion: "Please request a new OTP and try again.",
          },
        });
      }
      let result = await dd_registrations.update(
        { reg_email_verify: true },
        { where: { reg_email: user.reg_email } }
      );

      return res.status(200).send({
        status: true,
        message: "Email successfully verified",
        success: {
          description: "The email has been verified successfully.",
          suggestion: "You can now login with your verified email address.",
        },
        data: user,
      });
    } catch (err) {
      return res.status(500).send({
        status: false,
        message: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },
};
