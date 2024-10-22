
const { web_notify_about_me } = require("../../models/web/webNotifyAboutModel");
const {
    web_selected_notify_about_me,
} = require("../../models/web/webUserSelectedNotifyModel");
const { web_interested_in } = require("../../models/web/webIntrestedInModel");
const {
    web_blacklisted_token,
} = require("../../models/web/webBlacklistedTokenModel");
const { web_country_flag } = require("../../models/web/countryCodeWithFlages");
const phoneUtil =
    require("google-libphonenumber").PhoneNumberUtil.getInstance();
const nodemailer = require("../../controllers/nodemailer");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const moment = require("moment");

const { google } = require("googleapis");
const ScheduleMeeting = require("../../models/scheduleMeeting/scheduleMeetingModel");


const {
    dd_user_account_details,
} = require("../../models/userAcount/userAccountModel.js");
const { dd_user_configurations } = require("../../models/user/configurationModel.js");
const { sequelizeInstance } = require("../../util/database.js");
const { dd_registrations } = require("../../util/associations.js");
// const {}
module.exports = {
    webUserRegistration: async (req, res) => {
        const transaction = await sequelizeInstance.transaction()
        try {
            let data = req.body;
            let notifyMeSelectedOptions = req.body.reg_notify_me;
            let intrestedInSelectedOptions = req.body.reg_intrested_in;

            //transaction logic if something failed rollback
            data.created_from = "WEB";

            // let countryCode = phoneUtil.getRegionCodeForNumber(phoneUtil.parse(`${data.web_user_phone}`))
            // console.log(countryCode)
            // let numValid = phoneUtil.isValidNumberForRegion(phoneUtil.parse(`${data.web_user_phone}`, `${countryCode}`), `${countryCode}`)
            // const splitNumber = data.web_user_phone.split("-");
            // console.log(numValid)
            // console.log(splitNumber);
            // +91-8529631470
            // data.web_user_phone= splitNumber[1]
            //     let countryCode=""
            //     if (splitNumber[0] == "+91") {
            //         countryCode="IND"
            //     }
            //     if (splitNumber[0] == "+1") {
            //         countryCode="US"
            //     }
            //     const isValidNumber = await checkPhoneNumber(data.web_user_phone ,countryCode)
            //     // console.log("isValidNumber",isValidNumber )
            //     if (isValidNumber.data.valid == false) {
            //         console.log("phone number is invalid")
            //         // console.log(isValidNumber)
            //          return res.status(400).send({message: `Oh no! ${splitNumber[1]} is not a valid phone number.If you did not include the dialing code in the phone number, please make sure the country drop down field matches your phone number's country.`, status: false});
            //     }
            // if (selectedOptions.length == 0) {
            //   return res.status(400).send({
            //     message: "Please Select at least one Notify-About option",
            //     status: false,
            //   });
            // }
            //     // if (!numValid) {
            //     //     return res.status(400).send({message: `Invalid number according to country code ${splitNumber[0]}`, status: false});
            //     // }
            // console.log(selectedOptions.length);

            //  // Validate email format (at least two words after @)
            //  const emailRegex = /^[^\s@]+@[^\s@]{2,}\.[^\s@]+$/;
            //  if (!emailRegex.test(data.web_user_email)) {
            //      return res.status(400).send({message: "Email must have at least two words after @", status: false});
            //  }

            // console.log("--->", splitNumber[0]);
            // Validate Indi an phone number format (exactly 10 digits)
            const indianPhoneNumberRegex = /^(\+91[\-\s]?)?[0]?(91)?[789]\d{9}$/;
            const usPhoneNumberRegex = /^\+1[-\s]?[2-9]\d{2}[-\s]?[2-9]\d{6}$/;
            // if (splitNumber[0] == "+91") {
            //   console.log("ind executed");
            //   if (!indianPhoneNumberRegex.test(data.web_user_phone)) {
            //     return res.status(400).send({
            //       message: `Oh no! ${splitNumber[1]} is not a valid phone number.If you did not include the dialing code in the phone number, please make sure the country drop down field matches your phone number's country.`,
            //       status: false,
            //     });
            //   }
            // }

            // if (splitNumber[0] == "+1") {
            //   console.log("usa executed");
            //   if (!usPhoneNumberRegex.test(data.web_user_phone)) {
            //     return res.status(400).send({
            //       message: `Oh no! ${splitNumber[1]} is not a valid phone number.If you did not include the dialing code in the phone number, please make sure the country drop down field matches your phone number's country.`,
            //       status: false,
            //     });
            //   }
            // }

            // const passwordRegex =
            //   /^(?=.*[!@#$%^&*(),.?":{}|<>])(?=.*\d)(?=.*[A-Z])[A-Za-z\d!@#$%^&*(),.?":{}|<>]{6,}$/;
            // if (!passwordRegex.test(data.web_password)) {
            //   let message = "";
            //   if (data.web_password.length < 6) {
            //     message += " At least 6 characters long.";
            //   }
            //   if (!/(?=.*[A-Z])/.test(data.web_password)) {
            //     message += " At least one uppercase letter.";
            //   }
            //   if (!/(?=.*\d)/.test(data.web_password)) {
            //     message += " At least one number.";
            //   }
            //   if (!/(?=.*[!@#$%^&*(),.?":{}|<>])/.test(data.web_password)) {
            //     message += " At least one special character.";
            //   }
            //   return res.status(400).send({ message: message, status: false });
            // }

            const saltRounds = 10;
            const hashedPassword = await bcrypt.hash(data.reg_password, saltRounds);

            data.reg_password = hashedPassword;
            const findIsUserAlreadyExist = await dd_registrations.findOne({
                where: { reg_email: data.reg_email },
                raw: true,
            });
            // console.log("findIsUserAlreadyExist", findIsUserAlreadyExist);
            if (findIsUserAlreadyExist) {
                // if (findIsUserAlreadyExist.reg_status == "Inactive") {
                //   return res.status(400).send({
                //     message:
                //       "An account suspension request has been found for this email. Please contact support for assistance.",
                //     status: false,
                //   });
                // }
                return res
                    .status(400)
                    .send({ message: "user email already exist", status: false });
            }

            // Check if the phone number already exists in the database
            // console.log(data.web_user_phone);
            // const existingUser = await web_user_details.findOne({
            //   where: { web_user_phone: data.web_user_phone },
            // });
            // if (existingUser) {
            //   return res
            //     .status(400)
            //     .send({ message: "Phone number already exists.", status: false });
            // }
            let notifyMeSelectedList = [];
            let intrestedInSelectedList = [];
            const createdUser = await dd_registrations.create(data, { transaction: transaction });
            console.log("Notify-list", notifyMeSelectedOptions);
            console.log("intrestedInSelectedOptions", intrestedInSelectedOptions);

            for (let i = 0; i < notifyMeSelectedOptions.length; i++) {
                notifyMeSelectedList.push({
                    web_user_id: createdUser.dataValues.reg_id,
                    web_notify_me_id: parseInt(notifyMeSelectedOptions[i]),
                });
            }
            let selectL = [];
            for (let i = 0; i < notifyMeSelectedList.length; i++) {
                if (!isNaN(notifyMeSelectedList[i].web_notify_me_id)) {
                    selectL.push(notifyMeSelectedList[i]);
                }
            }
            for (let i = 0; i < intrestedInSelectedOptions.length; i++) {
                intrestedInSelectedList.push({
                    web_user_id: createdUser.dataValues.reg_id,
                    web_interested_in_id: parseInt(intrestedInSelectedOptions[i]),
                });
            }
            let intrestedInList = [];
            for (let i = 0; i < intrestedInSelectedList.length; i++) {
                if (!isNaN(intrestedInSelectedList[i].web_interested_in_id)) {
                    intrestedInList.push(intrestedInSelectedList[i]);
                }
            }

            // console.log(selectL);
            // console.log(intrestedInList);

            await web_selected_notify_about_me.bulkCreate(selectL, { transaction: transaction });
            await web_interested_in.bulkCreate(intrestedInList, { transaction: transaction });

            //create user account with default money 10lakh

            const regUserId = createdUser.dataValues.reg_id;

            await dd_user_account_details.create({ account_user_id: regUserId, account_funds_in_play: 100000, account_cash_left: 1000000, account_cash_deposit: 1000000, account_unallocated_cash: 1000000 }, { transaction: transaction });

            //Setting trading mode if user register
            await dd_user_configurations.create({ reg_id: regUserId }, { transaction: transaction })
            await transaction.commit();

            //send email
            data.email = createdUser.dataValues.reg_email;
            data.user = createdUser.dataValues.reg_username;

            const otherAttachments = [];
            let emailSubject = "Verify Your Email Address to Activate Your Account";
            let selectedTemplate = "webEmailVerification";

            // let fileName = `${userDetails.reg_username}-Profit-vs-Price`
            // await nodemailer.nodemailer(data, emailSubject, userData, fileName, selectedTemplate, otherAttachments)

            const userId = `${createdUser.dataValues.reg_id}`; // Replace with the actual user ID
            // const resetToken = generateResetToken(userId);
            let payload = {
                reg_id: createdUser.dataValues.reg_id,
                reg_email: createdUser.dataValues.reg_email,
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
            nodemailer.nodemailerForForgetPass(data, emailSubject, selectedTemplate);
            await dd_registrations.update(
                { web_token: token },
                { where: { reg_email: createdUser.dataValues.reg_email } }, { transaction: transaction }
            );

            return res.status(201).send({
                data: createdUser,
                message:
                    "Congratulations!Your registration was successful. You can now sign in..",
                status: true,
            });
        } catch (err) {
            console.log(err);
            // console.log(err.name);
            // console.log(err.message);
            await transaction.rollback();
            return res
                .status(500)
                .send({ message: "Server error", status: false, err: err.name });
        }
    },
    addNotifications: async (req, res) => {
        try {
            let data = req.body;
            const createdUser = await web_notify_about_me.bulkCreate(data);
            return res
                .status(201)
                .send({ message: "Notification Added Succesfully", status: true });
        } catch (err) {
            console.log(err);
            return res.status(500).send({ message: "Server error", status: false });
        }
    },

    webUserLogin: async (req, res) => {
        try {
            let data = req.body;
            const { reg_email, reg_password } = req.body;

            // Validate that email and password are not empty
            if (!reg_email || !reg_password) {
                return res.status(400).send({
                    message: "Email and password are required fields",
                    status: false,
                });
            }
            // Validate email format
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(reg_email)) {
                return res
                    .status(400)
                    .send({ message: "Invalid email format", status: false });
            }

            // Validate password length
            if (reg_password.length < 6) {
                return res.status(400).send({
                    message: "Password must be at least 6 characters long",
                    status: false,
                });
            }

            // Check if the user with the provided email exists in the database
            let user = await dd_registrations.findOne({
                where: { reg_email },
                raw: true,
            });

            if (!user) {
                return res.status(404).send({
                    message:
                        "Email not registered. Please make sure you have a valid account or sign up to create one.",
                    status: false,
                });
            }
            // if (user.reg_status == "Inactive") {
            //   return res.status(400).send({
            //     message:
            //       "An account suspension request has been found for this user. Please contact support for assistance.",
            //     status: false,
            //   });
            // }
            const passwordMatch = await bcrypt.compare(
                reg_password,
                user.reg_password
            );

            if (!passwordMatch) {
                return res
                    .status(401)
                    .send({ message: "Invalid email & password", status: false });
            }
            if (user.reg_email_verify == false) {
                data.email = user.reg_email;
                data.user = user.reg_username;

                const otherAttachments = [];
                let emailSubject = "Verify Your Email Address to Activate Your Account";
                let selectedTemplate = "webEmailVerification";

                // let fileName = `${userDetails.reg_username}-Profit-vs-Price`
                // await nodemailer.nodemailer(data, emailSubject, userData, fileName, selectedTemplate, otherAttachments)

                const userId = `${user.reg_id}`; // Replace with the actual user ID
                // const resetToken = generateResetToken(userId);
                let payload = {
                    reg_id: user.reg_id,
                    reg_email: user.reg_email,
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
                    { web_token: token },
                    { where: { reg_email: user.reg_email } }
                );
                return res.status(400).send({
                    message:
                        "Email not verified. Please check your email for the verification link.",
                    status: false,
                });
            }

            //create token
            // let payload = {
            //   web_user_id: user.web_user_id,
            //   web_user_email: user.web_user_email,
            // };
            // const secretKey = "AppleBall";
            // const token = jwt.sign(payload, secretKey);

            // Compare the provided password with the hashed password in the database

            // user.token = token;
            // User successfully authenticated
            return res.status(200).send({
                message: "You are now signed in. Redirecting to your dashboard..",
                status: true,
                data: user,
            });
        } catch (err) {
            console.log(err);
            return res.status(500).send({ message: "Server error", status: false });
        }
    },

    fetchSelectedNotifyData: async (req, res) => {
        try {
            let data = req.body;
            const userId = parseInt(req.params.user_id);
            let allSelectedNotification = await web_selected_notify_about_me.findAll({
                where: { web_user_id: userId },
                raw: true,
            });
            let user = await web_user_details.findOne({
                where: { web_user_id: userId },
                raw: true,
            });
            allSelectedNotification[0].web_user_name = user.web_user_name;

            return res.status(200).send({
                data: allSelectedNotification,
                message: "Success",
                status: true,
            });
        } catch (err) {
            console.log(err);
            return res.status(500).send({ message: "Server error", status: false });
        }
    },
    getAddedNotifications: async (req, res) => {
        try {
            const data = req.body;
            let bearerToken = req.headers.authorization;
            const tokenWithoutBearer = bearerToken.split(" ")[1];
            const isTokenblackListed = await web_blacklisted_token.findOne({
                where: { web_blt: tokenWithoutBearer },
            });
            if (isTokenblackListed) {
                return res
                    .status(403)
                    .send({ message: "Access Denied", status: false });
            }
            const allAddedNotifications = await web_notify_about_me.findAll();
            return res.status(200).send({
                data: allAddedNotifications,
                message: "Notification Added Succesfully",
                status: true,
            });
        } catch (err) {
            console.log(err);
            return res.status(500).send({ message: "Server error", status: false });
        }
    },
    webUserSignin: async (req, res) => {
        try {
            const data = req.body;
            const allAddedNotifications = await web_user_details.findOne({
                where: {
                    web_user_email: data.web_user_email,
                    web_password: data.web_password,
                },
            });
            if (!allAddedNotifications) {
                return res.status(404).send({ message: "Not found", status: false });
            }
            return res.status(200).send({ message: "Welcome back", status: true });
        } catch (err) {
            console.log(err);
            return res.status(500).send({ message: "Server error", status: false });
        }
    },
    webuserLogout: async (req, res) => {
        try {
            let data = req.body;
            const logOutToken = req.headers.authorization;
            const wbt = await web_blacklisted_token.create({ web_blt: logOutToken });

            return res
                .status(200)
                .send({ message: "User successfully logged out.", status: true });
        } catch (err) {
            console.log(err);
            return res.status(500).send({ message: "Server error", status: false });
        }
    },
    webuserForgetPassword: async (req, res) => {
        try {
            let data = req.body;
            const findIsUserAlreadyExist = await dd_registrations.findOne({
                where: { reg_email: data.reg_email },
                raw: true,
            });
            console.log(findIsUserAlreadyExist);
            if (!findIsUserAlreadyExist) {
                return res.status(404).send({
                    message:
                        "Unable to send the password reset link. Please ensure the provided email address is valid and associated with an existing account. If the issue persists, contact our support team for assistance.",
                    status: false,
                    data: null,
                });
            }
            // if (findIsUserAlreadyExist.reg_status == "Inactive") {
            //   return res.status(400).send({
            //     message:
            //       "An account suspension request has been found for this user. Please contact support for assistance.",
            //     status: false,
            //   });
            // }
            //    console.log(data)
            data.email = findIsUserAlreadyExist.reg_email;
            data.user = findIsUserAlreadyExist.reg_username;

            const otherAttachments = [];
            let emailSubject = "Reset Password";
            let selectedTemplate = "webForgetPassword";

            // let fileName = `${userDetails.reg_username}-Profit-vs-Price`
            // await nodemailer.nodemailer(data, emailSubject, userData, fileName, selectedTemplate, otherAttachments)

            const userId = `${findIsUserAlreadyExist.reg_id}`; // Replace with the actual user ID
            // const resetToken = generateResetToken(userId);
            let payload = {
                reg_id: findIsUserAlreadyExist.reg_id,
                reg_email: findIsUserAlreadyExist.reg_email,
            };
            const secretKey =
                "5+5`3LaZLjE[>nBq10tLcZ-{?/HlG]:uJZZ[A@LJZ/q+BcG^bBMtA(POv!}l2IohUBB/,%tNMep=B5]6GMLi:uJ}Bpm89`/FRlPG)Q8;K)~`:gI+I?";
            const token = jwt.sign(payload, secretKey, { expiresIn: 60 * 5 });

            //   const timestamp = moment().add(300, "seconds").valueOf();
            const timestamp = new Date().getTime() + 300000;
            console.log("timestamp-->", timestamp);
            const resetLink = `https://dozendiamonds.com/Home/reset_userpassword_page?token=${token}`;
            // const resetLink = `http://localhost/DozenDiamond/Home/reset_userpassword_page?token=${token}`;
            data.message = `We received a request to reset the password for your account. If you did not make this request, please ignore this email.To reset your password, please click on the following link:`;
            data.resetLink = resetLink;
            // console.log('Reset Link:', resetLink);
            nodemailer.nodemailerForForgetPass(data, emailSubject, selectedTemplate);
            // return res.status(200).send({message:"A password reset link has been sent to your registered email address. Please check your inbox and follow the instructions to reset your password." , status:true ,data:{token:token}})
            return res.status(200).send({
                message:
                    "A password reset link has been sent to your registered email address. Please check your inbox and follow the instructions to reset your password.",
                status: true,
                data: null,
                token: token,
            });
        } catch (err) {
            console.log(err);
            return res.status(500).send({ message: "Server error", status: false });
        }
    },
    verifyWebUserEmail: async (req, res) => {
        try {
            let data = req.body;
            if (!data.reg_email) {
                return res.status(400).send({
                    message: "Invalid request: reg_email is a required field.",
                    status: false,
                    data: null,
                });
            }
            const findIsUserAlreadyExist = await dd_registrations.findOne({
                where: { reg_email: data.reg_email },
                raw: true,
            });
            console.log(findIsUserAlreadyExist);
            if (!findIsUserAlreadyExist) {
                return res.status(404).send({
                    message:
                        "Unable to send the email verification link. Please ensure the provided email address is valid and associated with an existing account. If the issue persists, contact our support team for assistance.",
                    status: false,
                    data: null,
                });
            }
            // if (findIsUserAlreadyExist.reg_status == "Inactive") {
            //   return res.status(400).send({
            //     message:
            //       "An account suspension request has been found for this user. Please contact support for assistance.",
            //     status: false,
            //   });
            // }
            //    console.log(data)
            data.email = findIsUserAlreadyExist.reg_email;
            data.user = findIsUserAlreadyExist.reg_username;

            const otherAttachments = [];
            let emailSubject = "Verify Your Email Address to Activate Your Account";
            let selectedTemplate = "webEmailVerification";

            // let fileName = `${userDetails.reg_username}-Profit-vs-Price`
            // await nodemailer.nodemailer(data, emailSubject, userData, fileName, selectedTemplate, otherAttachments)

            const userId = `${findIsUserAlreadyExist.reg_id}`; // Replace with the actual user ID
            // const resetToken = generateResetToken(userId);
            let payload = {
                reg_id: findIsUserAlreadyExist.reg_id,
                reg_email: findIsUserAlreadyExist.reg_email,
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
            nodemailer.nodemailerForForgetPass(data, emailSubject, selectedTemplate);
            await dd_registrations.update(
                { web_token: token },
                {
                    where: {
                        reg_email: findIsUserAlreadyExist.reg_email,
                    },
                }
            );
            // return res.status(200).send({message:"A password reset link has been sent to your registered email address. Please check your inbox and follow the instructions to reset your password." , status:true ,data:{token:token}})
            return res.status(200).send({
                message:
                    "A verification link has been sent to your registered email address. Please check your inbox and follow the instructions to complete the email verification process.",
                status: true,
                data: null,
            });
        } catch (err) {
            console.log(err);
            return res.status(500).send({ message: "Server error", status: false });
        }
    },

    webUserCreateNewPassword: async (req, res) => {
        try {
            let data = req.body;
            let token = req.body.token;

            if (!token) {
                return res.status(400).send({
                    message: "Reset token is required to create new password",
                    status: false,
                });
            }
            const secretKey =
                "5+5`3LaZLjE[>nBq10tLcZ-{?/HlG]:uJZZ[A@LJZ/q+BcG^bBMtA(POv!}l2IohUBB/,%tNMep=B5]6GMLi:uJ}Bpm89`/FRlPG)Q8;K)~`:gI+I?";
            let deCryptedToken = "";
            jwt.verify(token, secretKey, async (err, decode) => {
                if (err) {
                    console.log("err-message", err.message);
                    return res.status(400).send({ message: err.message, status: false });
                } else {
                    deCryptedToken = decode;
                    const saltRounds = 10;
                    const hashedPassword = await bcrypt.hash(
                        data.new_password,
                        saltRounds
                    );

                    data.reg_password = hashedPassword;
                    const findIsUserAlreadyExist = await dd_registrations.findOne({
                        where: { reg_id: deCryptedToken.reg_id },
                        raw: true,
                    });
                    console.log(findIsUserAlreadyExist);
                    console.log(data);

                    // if (findIsUserAlreadyExist) {
                    //   const isOldPassword = await bcrypt.compare(
                    //     data.new_password,
                    //     data.reg_password
                    //   );
                    //   console.log("isOldPassword", isOldPassword);
                    //   if (isOldPassword) {
                    //     return res.status(400).send({
                    //       message:
                    //         "Password update failed. New password must be different from the old one.",
                    //       status: false,
                    //     });
                    //   }
                    // }
                    await dd_registrations.update(
                        { reg_password: data.reg_password },
                        { where: { reg_id: deCryptedToken.reg_id } }
                    );

                    // const updatedPassword = await web_user_details.findOne({ where: { web_user_id: deCryptedToken.web_user_id }, raw: true })
                    // console.log(updatedPassword)
                    return res.status(200).send({
                        message: "Password updated successfully",
                        status: true,
                        data: null,
                    });
                }
            });
        } catch (err) {
            // console.log(err)
            return res
                .status(500)
                .send({ message: "Server error", status: false, err: err.message });
        }
    },
    webCreateFlags: async (req, res) => {
        try {
            let data = req.body;
            data.web_country_flag = "../assets/flags1/ind.png";
            const addCountries = await web_country_flag.create(data);
            return res.status(200).send({
                message: "Country flag is added",
                status: true,
                data: addCountries,
            });
        } catch (err) {
            console.log(err);
            return res.status(500).send({ message: "Server error", status: false });
        }
    },

    sendWebsiteMessageNotification: async (req, res) => {
        try {
            let data = req.body;
            // const attachments = [
            //         {
            //             filename: 'emailVerificationIcon.png',
            //             path: global.__basedir + '/assets/emailVerificationIcon.png',
            //             cid: 'envelopeLogo@123'
            //         }
            // ];
            console.log(data);
            let emailSubject = "New enquiry on Dozen Diamonds website.";
            let selectedTemplate = "enquiry";
            nodemailer.sendContactFormEmail(data, emailSubject, selectedTemplate);

            return res.status(200).send({
                message:
                    "Your message has been successfully submitted. Thank you for reaching out!",
                status: true,
            });
        } catch (err) {
            console.log(err);
            return res
                .status(500)
                .send({ msg: "Server Error", status: false, err: err.message });
        }
    },

    scheduledMeetingController: async (req, res) => {
        try {
            const {
                fullName,
                email,
                fromDateTime,
                toDateTime,
                title,
                duration,
                city,
            } = req.body;

            if (new Date(fromDateTime) >= new Date(toDateTime)) {
                console.error("Error: Invalid time range");
                return res.status(400).json({ error: "Invalid time range" });
            }

            const validDurations = ["15mins", "30mins", "60mins"];
            let validatedDuration = duration.toLowerCase();
            if (!isNaN(parseInt(validatedDuration))) {
                validatedDuration = `${validatedDuration}mins`;
            } else if (!validatedDuration.endsWith("mins")) {
                validatedDuration += "mins";
            }

            if (!validDurations.includes(validatedDuration)) {
                return res.status(400).json({ error: "Invalid duration" });
            }
            const meeting = await ScheduleMeeting.create({
                fullName,
                email,
                fromDateTime,
                toDateTime,
                title,
                duration: validatedDuration,
                city,
            });
            //create event in calander
            await createGoogleCalanderEvent({
                fullName,
                email,
                fromDateTime,
                toDateTime,
                title,
                duration: validatedDuration,
                city,
            });
            let data = {};
            data.email = req.body.email;
            data.user = req.body.fullName;
            // data.message = `We received a request to delete your Dozen Diamonds account.If you did not make this request.Please note that your account deletion will be processed within the next 24 hours. If you did not initiate this request,
            //       kindly contact our support team immediately.`;
            // data.message = `We want to confirm that we have received and processed your request to delete your Dozen Diamonds account. Your account deletion has been successfully completed.If you did not initiate this request, kindly contact our support team immediately.`;
            data.meeting_title = req.body.title;
            data.meeting_date = req.body.fromDateTime;
            data.meeting_duration = `${req.body.duration} minutes`;
            data.city = req.body.city;
            const otherAttachments = [];
            let emailSubject = "Confirmation: Your Meeting Request Received.";
            let selectedTemplate = "meetingSchedule";

            // let fileName = `${userDetails.reg_username}-Profit-vs-Price`
            // await nodemailer.nodemailer(data, emailSubject, userData, fileName, selectedTemplate, otherAttachments)

            // const userId = `${foundedRegisterUser.reg_id}`; // Replace with the actual user ID
            // // const resetToken = generateResetToken(userId);
            // let payload = {
            //   reg_id: foundedRegisterUser.reg_id,
            //   reg_email: foundedRegisterUser.reg_email,
            // };
            await nodemailer.nodemailerForForgetPass(
                data,
                emailSubject,
                selectedTemplate
            );
            return res.status(201).json({
                message:
                    "Your request for a meeting has been successfully received by our team",
                status: true,
            });
        } catch (error) {
            // console.error("Error scheduling meeting:", error);
            res
                .status(500)
                .json({ error: "An error occurred while scheduling the meeting" });
        }
    },
};
