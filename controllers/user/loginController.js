const bcrypt = require("bcrypt");

const {
  dd_registrations,
  dd_user_configurations,
} = require("../../util/associations.js");

const { Op } = require("sequelize");
const { dd_user_investment } = require("../../models/dd_user_investment.js");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel.js");

const { dd_login_audit } = require("../../models/user/configurationModel.js");
const {
  createDDLogger,
} = require("../../controllers/logs/ddLogsController.js");
const moment = require("moment");

const nodemailer = require("../nodemailer.js");

const phoneUtil =
  require("google-libphonenumber").PhoneNumberUtil.getInstance();
const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const emailRxforlst2Char = /\@[^.]{2,}\./;
const passRegex =
  /^(?=.*[A-Za-z])(?=.*\d)(?=.*[A-Z])(?=.*[!@#$%^&*()\-_=+{};:,<.>]).{8,}$/;
const passRegexLwChar = /^(?=.*[a-z])/;
const passRegexUpChar = /^(?=.*[A-Z])/;
const passRegexDiChar = /^(?=.*\d)/;
const passRegexSpChar = /^(?=.*[!@#$%^&*()\-_=+{};:,<.>])/;
const passRegexLgChar = /^[A-Za-z\d@$!%*?&].{7,}/;
const {
  validateFields,
  validatePassword,
  validateEmail,
  validatePhoneNumber,
  checkEmailAndPhoneExistence,
} = require("../../helpers/validators.js");
const { performance } = require("perf_hooks");
const {
  performanceLogger,
} = require("../../controllers/logs/performanceLog.js");
const { sequelizeInstance } = require("../../util/database.js");
const { isEmptyOrSpaces } = require("../../helpers/generalHelper.js");
const { error } = require("console");
const { web_personal } = require("../../models/web/webNotifyAboutModel.js");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel.js");
const {
  dd_broker_agents,
} = require("../../models/brokerAgent/brokerAgentModel.js");
const {
  dd_broker_customer_agents,
} = require("../../models/brokerCustomerAgent/brokerCustomerAgentModel.js");
const { dd_fcm_token } = require("../../models/firebase/ddFCMTokenModel.js");
const { fcm } = require("googleapis/build/src/apis/fcm/index.js");
const { OAuth2Client } = require('google-auth-library');
const client = new OAuth2Client("1044513120066-ilfrajov5ie6iipjgt3apco53j67flq7.apps.googleusercontent.com");

const registerUser = async (req, res) => {
  const transaction = await sequelizeInstance.transaction();
  try {
    performance.mark("start");
    const { firstName, lastName, password, emailId, mobileNo, fcm_token } = req.body;

    const fieldErrors = validateFields(req);
    if (fieldErrors.length > 0) {
      return res.status(400).send({ status: false, errors: fieldErrors });
    }

    const passwordErrors = validatePassword(password);
    if (passwordErrors.length > 0) {
      return res.status(400).send({ status: false, errors: passwordErrors });
    }

    const emailError = validateEmail(emailId);
    if (emailError) {
      return res.status(400).send({
        status: false,
        message: emailError.message,
        error: {
          description: emailError.message,
          suggestion:
            "Ensure the email address follows the standard format (e.g., user@example.com).",
        },
      });
    }

    const phoneError = validatePhoneNumber(mobileNo);
    if (phoneError) {
      return res.status(400).send({
        status: false,
        message: phoneError.message,
        error: {
          description: phoneError.message,
          suggestion:
            "Please use a different phone number or log in if this phone number is already associated with an existing account.",
        },
      });
    }

    const userName = `${firstName.trim()} ${lastName.trim()}`;

    // Check if the email exists in inactive status and update
    const checkEmailExistence = await dd_registrations.findOne({
      attributes: ["reg_id"],
      where: { reg_email: emailId, reg_status: "INACTIVE" },
      raw: true,
    });

    if (checkEmailExistence) {
      const userIdPK = checkEmailExistence.reg_id;
      let encryptedPassword = "";
      const canBeUsedWithConcatenationLogic = userIdPK >= 5150;
      if (canBeUsedWithConcatenationLogic) {
        const concatenatedPassword = password + userIdPK;
        encryptedPassword = await bcrypt.hash(concatenatedPassword, 10);
      } else {
        encryptedPassword = await bcrypt.hash(password, 10);
      }
      await dd_registrations.update(
        {
          reg_status: "ACTIVE",
          reg_username: userName,
          reg_password: encryptedPassword,
          reg_mobile: mobileNo,
        },
        { where: { reg_id: userIdPK }, transaction }
      );
      await transaction.commit();
      return res.status(201).send({
        status: true,
        message: "User has been successfully registered.",
        success: {
          description: "User has been successfully registered.",
          suggestion: "You can now log in to your account.",
        },
      });
    }

    // Check if email or phone already exists
    const existenceError = await checkEmailAndPhoneExistence(emailId, mobileNo);
    if (existenceError) {
      return res.status(400).send({
        status: false,
        message: existenceError.message,
        error: {
          description: existenceError.message,
          suggestion: existenceError.suggestion,
        },
      });
    }

    // First create the user record (to get the user ID)
    const userRegistered = await dd_registrations.create(
      {
        reg_username: userName,
        reg_email: emailId,
        reg_password: "", // Placeholder, will update after hashing
        reg_mobile: mobileNo,
      },
      { transaction }
    );
    if (fcm_token) {
      await upsertFcmToken(userRegistered.reg_id, fcm_token);
    }



    const userIdPK = userRegistered.reg_id; // Get assigned user ID
    let encryptedPassword = "";
    const canBeUsedWithConcatenationLogic = userIdPK >= 5150;
    if (canBeUsedWithConcatenationLogic) {
      const concatenatedPassword = password + userIdPK;
      encryptedPassword = await bcrypt.hash(concatenatedPassword, 10);
    } else {
      encryptedPassword = await bcrypt.hash(password, 10);
    }
    // Update the user record with hashed password
    await dd_registrations.update(
      { reg_password: encryptedPassword },
      { where: { reg_id: userIdPK }, transaction }
    );

    // Insert trading modes
    const tradingModes = ["SIMULATION-PAPER", "REALTIME-PAPER", "REAL"];
    const existingCount = await dd_recent_run.count({
      where: { user_id: userIdPK },
    });

    if (existingCount < 3) {
      for (const mode of tradingModes) {
        const existingMode = await dd_recent_run.count({
          where: { user_id: userIdPK, trading_mode: mode },
        });

        if (existingMode === 0) {
          await dd_recent_run.create({
            user_id: userIdPK,
            recent_run_id: 0,
            trading_mode: mode,
          });
        }
      }
    }

    const recent_run = await dd_recent_run.findOne({
      where: { user_id: userIdPK, trading_mode: "SIMULATION-PAPER" },
      raw: true,
    });

    await dd_user_account_details.create(
      {
        account_user_id: userIdPK,
        account_funds_in_play: 1000000,
        account_cash_left: 1000000,
        account_cash_deposit: 1000000,
        account_unallocated_cash: 1000000,
        account_cash_for_new_ladders: 1000000,
        account_trading_mode: "SIMULATION-PAPER",
        recent_run: recent_run?.recent_run_id,
      },
      { transaction }
    );

    await dd_user_configurations.create({ reg_id: userIdPK }, { transaction });

    await transaction.commit();

    performance.mark("end");
    performance.measure("registerUser", "start", "end");
    const duration = performance.getEntriesByName("registerUser")[0].duration;

    performanceLogger.info(`registerUser took ${duration}ms`);

    return res.status(201).send({
      status: true,
      message: "User has been successfully registered.",
      success: {
        description: "User has been successfully registered.",
        suggestion: "You can now log in to your account.",
      },
    });
  } catch (err) {
    await transaction.rollback();
    console.error(err);
    return res.status(500).send({
      status: false,
      message: "Server error.",
      error: {
        description: "An error occurred on the server.",
        suggestion: "Please try again later or contact support for assistance.",
      },
    });
  }
};
const userLogin = async (req, res) => {
  try {
    const { useremail, password, fcm_token } = req.body;
    const isEmailValid = emailRegex.test(useremail);
    const transaction = await sequelizeInstance.transaction();
    if (!isEmailValid) {
      return res.status(400).json({
        status: false,
        error: {
          description: "The provided email address is invalid.",
          suggestion: "Please enter a valid email address and try again.",
        },
        message: "Please enter a valid email address",
      });
    }

    const user = await dd_registrations.findOne({
      attributes: [
        "reg_id",
        "reg_username",
        "reg_password",
        "reg_mpin",
        "reg_email_verify",
        "reg_email",
        "reg_account_status",
        "broker_admin",
      ],
      where: { reg_email: useremail, reg_status: "ACTIVE" },
      raw: true,
    });

    if (!user) {
      return res.status(400).json({
        status: false,
        error: {
          description: "The provided email or password is incorrect.",
          suggestion: "Please double-check your credentials and try again.",
        },
        message:
          "Invalid credentials, please provide correct email and password.",
      });
    }
    if (!user.reg_create_app_account == 0) {
      return res.status(400).json({
        status: false,
        error: {
          description: "The provided email or password is incorrect.",
          suggestion: "Please double-check your credentials and try again.",
        },
        message:
          "Invalid credentials, please provide correct email and password.",
      });
    }
    if (!user.reg_email_verify) {
      return res.status(400).json({
        status: false,
        error: {
          description: "User's email address is not verified.",
          suggestion: "Please check your email for verification instructions.",
        },
        message: "Please verify your email address",
      });
    }
    let isPasswordValid = "";
    const canBeUsedWithConcatenationLogic = user.reg_id >= 5150;
    if (canBeUsedWithConcatenationLogic) {
      const concatenatedPassword = password + user.reg_id;
      isPasswordValid = await bcrypt.compare(
        concatenatedPassword,
        user.reg_password
      );
    } else {
      isPasswordValid = await bcrypt.compare(password, user.reg_password);
    }
    if (!isPasswordValid) {
      return res.status(400).json({
        status: false,
        error: {
          description: "The provided email or password is incorrect.",
          suggestion: "Please double-check your credentials and try again.",
        },
        message:
          "Invalid credentials, please provide correct email and password.",
      });
    }

    const checkDetails = await dd_user_account_details.findOne({
      where: { account_user_id: user.reg_id, isAccountDetailsDeleted: false },
    });
    const recent_run = await dd_recent_run.findOne({
      where: { user_id: user.reg_id, trading_mode: "SIMULATION-PAPER" },
      raw: true,
    });
    if (fcm_token) {
      await upsertFcmToken(user.reg_id, fcm_token);
    }
    if (!checkDetails) {
      await dd_user_account_details.create(
        {
          account_user_id: user.reg_id,
          account_funds_in_play: 1000000,
          account_cash_left: 1000000,
          account_cash_deposit: 1000000,
          account_unallocated_cash: 1000000,
          account_cash_for_new_ladders: 1000000,
          account_trading_mode: "SIMULATION-PAPER",
          recent_run: recent_run?.recent_run_id,
        },
        { transaction }
      );
      await dd_user_configurations.create(
        { reg_id: user.reg_id },
        { transaction }
      );
      await transaction.commit();
      const emailExists = await web_personal.findOne({
        where: { CompanyEmail: user.reg_email },
        attributes: ["CompanyEmail"],
      });

      if (!emailExists) {
        try {
          await dd_login_audit.create({
            type: "Password Login",
            email: user.reg_email,
          });
        } catch (auditError) {
          console.error("Audit creation failed:", auditError.message);
          return res.status(500).send({
            status: false,
            message: "Internal Server Error",
            error: {
              description: "Failed to create audit log.",
              suggestion: "Please try again later.",
            },
          });
        }
      }

      return res.json({
        status: true,
        data: {
          reg_id: user.reg_id,
          reg_username: user.reg_username,
          reg_email: user.reg_email,
          reg_mpin_exist: !!user.reg_mpin,
          broker_admin: user.broker_admin,
        },
        message: "User has been logged in successfully.",
      });
    }
    const tradingModes = ["SIMULATION-PAPER", "REALTIME-PAPER", "REAL"];
    const userId = user.reg_id;

    const existingCount = await dd_recent_run.count({
      where: {
        user_id: userId,
      },
    });

    if (existingCount < 3) {
      // Insert the trading modes for the user
      for (const mode of tradingModes) {
        // Check if this specific trading mode already exists for the user
        const existingMode = await dd_recent_run.count({
          where: {
            user_id: userId,
            trading_mode: mode,
          },
        });

        if (existingMode === 0) {
          // Insert the trading mode if it doesn't already exist for this user
          await dd_recent_run.create({
            user_id: userId,
            recent_run_id: 0,
            trading_mode: mode,
          });
        }
      }
    } else {
      console.log(
        `User ${userId} already has 3 trading modes. No further inserts allowed.`
      );
    }
    // for (const mode of tradingModes) {
    //   await dd_recent_run.create({
    //     userId: user.reg_id,
    //     recent_run_id: 0,
    //     TradingMode: mode,
    //   });
    // }
    const emailExists = await web_personal.findOne({
      where: { CompanyEmail: user.reg_email },
    });
    if (!emailExists) {
      try {
        await dd_login_audit.create({
          type: "Password Login",
          email: user.reg_email,
        });
      } catch (auditError) {
        console.error("Audit creation failed:", auditError.message);
        return res.status(500).send({
          status: false,
          message: "Internal Server Error",
          error: {
            description: "Failed to create audit log.",
            suggestion: "Please try again later.",
          },
        });
      }
    }

    await transaction.commit();
    return res.json({
      status: true,
      data: {
        reg_id: user.reg_id,
        reg_username: user.reg_username,
        reg_email: user.reg_email,
        reg_mpin_exist: !!user.reg_mpin,
        reg_account_status: user.reg_account_status,
        broker_admin: user.broker_admin,
      },
      message: "User has been logged in successfully.",
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      status: false,
      error: {
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      message: "Server error",
    });
  }
};

const generateMpin = async (req, res) => {
  try {
    const { mPinNo, confirmMpinNo, userId } = req.body;

    if (isEmptyOrSpaces(userId)) {
      return res.status(404).send({
        status: false,
        message: "Error, we are unable to find your account.",
        error: {
          description: "User account not found",
          suggestion: "Please ensure you have provided the correct user ID.",
        },
      });
    } else if (isEmptyOrSpaces(mPinNo) || isEmptyOrSpaces(confirmMpinNo)) {
      return res.status(400).send({
        status: false,
        message: "Please provide both M-PIN and confirm M-PIN.",
        error: {
          description: "Missing mandatory fields",
          suggestion: "Both M-PIN and confirm M-PIN are required.",
        },
      });
    } else if (mPinNo.length !== 6) {
      return res.status(400).send({
        status: false,
        message: "The length of the M-PIN should be 6.",
        error: {
          description: "Invalid M-PIN length",
          suggestion: "Please enter a 6-digit M-PIN.",
        },
      });
    } else if (mPinNo !== confirmMpinNo) {
      return res.status(400).send({
        status: false,
        message: "M-PIN and confirm M-PIN do not match.",
        error: {
          description: "Mismatched M-PINs",
          suggestion: "Ensure that both M-PINs are identical.",
        },
      });
    } else {
      const user = await dd_registrations.findByPk(userId);

      if (!user) {
        return res.status(404).send({
          status: false,
          message: "Invalid user ID. User not found.",
          error: {
            description: "User not found",
            suggestion: "Please provide a valid user ID.",
          },
        });
      }

      const mpinExist = await dd_registrations.findOne({
        where: {
          reg_mpin: mPinNo,
          reg_id: userId,
        },
      });

      if (mpinExist) {
        return res.status(400).send({
          status: false,
          message:
            "Your new M-PIN must be different from your previously used M-PIN.",
          error: {
            description: "Duplicate M-PIN",
            suggestion: "Please choose a different M-PIN.",
          },
        });
      } else {
        const [mpinGenerated] = await dd_registrations.update(
          { reg_mpin: mPinNo },
          { where: { reg_id: userId } }
        );

        if (mpinGenerated) {
          return res.status(201).send({
            status: true,
            message: "M-PIN has been successfully generated.",
            success: {
              description: "M-PIN generation successful",
              suggestion: "You can now use your M-PIN for authentication.",
            },
          });
        } else {
          return res.status(500).send({
            status: false,
            message: "Error, we are unable to generate M-PIN.",
            error: {
              description: "Failed to generate M-PIN",
              suggestion: "Please try again later.",
            },
          });
        }
      }
    }
  } catch (err) {
    res.status(500).send({
      status: false,
      message: "Server Error",
      error: {
        description: "An error occurred on the server.",
        suggestion: "Please try again later or contact support for assistance.",
      },
      err: err.message,
    });
  }
};

const validateMpin = async (req, res) => {
  try {
    const { mPinNo, userId, fcm_token } = req.body;

    if (isEmptyOrSpaces(mPinNo)) {
      return res.status(400).send({
        status: false,
        message: "Please provide your M-PIN.",
        error: {
          description: "Missing M-PIN",
          suggestion: "Please enter your M-PIN to proceed.",
        },
      });
    } else if (isEmptyOrSpaces(userId)) {
      return res.status(404).send({
        status: false,
        message: "Error, we are unable to find your account.",
        error: {
          description: "User ID not provided",
          suggestion: "Please provide your user ID to proceed.",
        },
      });
    } else {
      const user = await dd_registrations.findByPk(userId);

      if (!user) {
        return res.status(404).send({
          status: false,
          message: "Invalid user ID. User not found.",
          error: {
            description: "User not found",
            suggestion: "Please provide a valid user ID.",
          },
        });
      }

      if (fcm_token) {
        await upsertFcmToken(userId, fcm_token);
      }
      const mpinExist = await dd_registrations.findOne({
        where: {
          reg_mpin: mPinNo,
          reg_id: userId,
        },
      });


      if (mpinExist) {
        const emailExists = await web_personal.findOne({
          where: { CompanyEmail: mpinExist?.dataValues?.reg_email },
        });
        if (!emailExists) {
          try {
            await dd_login_audit.create({
              type: "M-PIN Login",
              email: mpinExist?.dataValues?.reg_email,
            });
          } catch (auditError) {
            console.error("Audit creation failed:", auditError.message);
            return res.status(500).send({
              status: false,
              message: "Internal Server Error",
              error: {
                description: "Failed to create audit log.",
                suggestion: "Please try again later.",
              },
            });
          }
        }
        return res.status(200).send({
          status: true,
          message: "M-PIN is validated successfully!",
          success: {
            description: "M-PIN validation successful",
            suggestion: "You can now proceed with your request.",
          },
        });
      } else {
        return res.status(400).send({
          status: false,
          message: "Invalid M-PIN. Please provide the correct M-PIN.",
          error: {
            description: "Invalid M-PIN",
            suggestion: "Please ensure you have entered the correct M-PIN.",
          },
        });
      }
    }


  } catch (err) {
    res.status(500).send({
      status: false,
      message: "Server Error",
      error: {
        description: "An error occurred on the server.",
        suggestion: "Please try again later or contact support for assistance.",
      },
      err: err.message,
    });
  }
};


const upsertFcmToken = async (fcm_user_id, fcm_token) => {
  try {
    const existingRecord = await dd_fcm_token.findOne({
      where: { fcm_user_id, fcm_token },
    });

    if (existingRecord) {
      console.log("Token already exists for this user. No action taken.");
      return existingRecord;
    }

    const differentUserRecord = await dd_fcm_token.findOne({
      where: { fcm_token },
    });

    if (differentUserRecord) {
      await dd_fcm_token.destroy({ where: { fcm_token } });
    }

    const newRecord = await dd_fcm_token.create({ fcm_user_id, fcm_token });
    console.log("New token inserted:", newRecord.toJSON());

    return true;
  } catch (error) {
    console.error("Error updating FCM token:", error);
    throw error;
  }
};


async function verifyGoogleToken(token) {
  try {
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: "1044513120066-omqslede5hcqoot6pn4okdn8ccsfvr6t.apps.googleusercontent.com",
    });
    const payload = ticket.getPayload();
    console.log("Verified Payload: " + JSON.stringify(payload));
    return payload;
  } catch (error) {
    console.error('Google token verification failed:', error);
    console.error(error); //log the complete error object.
    return null;
  }
}

const googleSignUpAuthenication = async (req, res) => {
  try {
    const { token, fcm_token } = req.body;

    const payload = await verifyGoogleToken(token);
    if (!payload) {
      return res.status(401).json({ error: 'Invalid Google token' });
    }
    const emailError = validateEmail(payload.email);
    if (emailError) {
      return res.status(400).send({
        status: false,
        message: emailError.message,
        error: {
          description: emailError.message,
          suggestion:
            "Ensure the email address follows the standard format (e.g., user@example.com).",
        },
      });
    }

    const checkEmail = await dd_registrations.findOne({
      where: { reg_email: payload.email },
    });
    if (checkEmail) {
      return res.status(400).send({
        status: false,
        message: "Email already exists",
        error: {
          description: "Email already exists",
          suggestion: "Please use a different email address.",
        },
      });
    }

    const userRegistered = await dd_registrations.create(
      {
        reg_username: payload.name,
        reg_email: payload.email,
        reg_password: "", // Placeholder, will update after hashing
      }
    );

    if (fcm_token) {
      await upsertFcmToken(userRegistered.reg_id, fcm_token);
    }


    const tradingModes = ["SIMULATION-PAPER", "REALTIME-PAPER", "REAL"];
    const existingCount = await dd_recent_run.count({
      where: { user_id: userRegistered.reg_id },
    });

    if (existingCount < 3) {
      for (const mode of tradingModes) {
        const existingMode = await dd_recent_run.count({
          where: { user_id: userRegistered.reg_id, trading_mode: mode },
        });

        if (existingMode === 0) {
          await dd_recent_run.create({
            user_id: userRegistered.reg_id,
            recent_run_id: 0,
            trading_mode: mode,
          });
        }
      }
    }

    const recent_run = await dd_recent_run.findOne({
      where: { user_id: userRegistered.reg_id, trading_mode: "SIMULATION-PAPER" },
      raw: true,
    });

    await dd_user_account_details.create(
      {
        account_user_id: userRegistered.reg_id,
        account_funds_in_play: 1000000,
        account_cash_left: 1000000,
        account_cash_deposit: 1000000,
        account_unallocated_cash: 1000000,
        account_cash_for_new_ladders: 1000000,
        account_trading_mode: "SIMULATION-PAPER",
        recent_run: recent_run?.recent_run_id,
      }
    );


    await dd_user_configurations.create({ reg_id: userRegistered.reg_id });

    return res.status(201).send({
      status: true,
      message: "User has been successfully registered.",
      success: {
        description: "User has been successfully registered.",
        suggestion: "You can now log in to your account.",
      },
    });
  } catch (err) {
    res.status(500).send({
      status: false,
      message: "Server Error",
      error: {
        description: "An error occurred on the server.",
        suggestion: "Please try again later or contact support for assistance.",
      },
      err: err.message,
    });
  }
}

const googleSignInAuthenication = async (req, res) => {
  try {
    const { token, fcm_token } = req.body;

    const payload = await verifyGoogleToken(token);
    if (!payload) {
      return res.status(401).json({ error: 'Invalid Google token' });
    }

    const isEmailValid = emailRegex.test(payload.email);
    if (!isEmailValid) {
      return res.status(400).json({
        status: false,
        error: {
          description: "The provided email address is invalid.",
          suggestion: "Please enter a valid email address and try again.",
        },
        message: "Please enter a valid email address",
      });
    }

    const user = await dd_registrations.findOne({
      attributes: [
        "reg_id",
        "reg_username",
        "reg_password",
        "reg_mpin",
        "reg_email_verify",
        "reg_email",
        "reg_account_status",
        "broker_admin",
      ],
      where: { reg_email: payload.email, reg_status: "ACTIVE" },
      raw: true,
    });

    if (!user) {
      return res.status(400).json({
        status: false,
        error: {
          description: "The provided email or password is incorrect.",
          suggestion: "Please double-check your credentials and try again.",
        },
        message:
          "Invalid credentials, please provide correct email and password.",
      });
    }

    const checkDetails = await dd_user_account_details.findOne({
      where: { account_user_id: user.reg_id, isAccountDetailsDeleted: false },
    });

    const recent_run = await dd_recent_run.findOne({
      where: { user_id: user.reg_id, trading_mode: "SIMULATION-PAPER" },
      raw: true,
    });

    if (fcm_token) {
      await upsertFcmToken(user.reg_id, fcm_token);
    }

    if (!checkDetails) {
      await dd_user_account_details.create(
        {
          account_user_id: user.reg_id,
          account_funds_in_play: 1000000,
          account_cash_left: 1000000,
          account_cash_deposit: 1000000,
          account_unallocated_cash: 1000000,
          account_cash_for_new_ladders: 1000000,
          account_trading_mode: "SIMULATION-PAPER",
          recent_run: recent_run?.recent_run_id,
        }
      );
      await dd_user_configurations.create(
        { reg_id: user.reg_id }
      );

      const emailExists = await web_personal.findOne({
        where: { CompanyEmail: user.reg_email },
        attributes: ["CompanyEmail"],
      });

      if (!emailExists) {
        try {
          await dd_login_audit.create({
            type: "Password Login",
            email: user.reg_email,
          });
        } catch (auditError) {
          console.error("Audit creation failed:", auditError.message);
          return res.status(500).send({
            status: false,
            message: "Internal Server Error",
            error: {
              description: "Failed to create audit log.",
              suggestion: "Please try again later.",
            },
          });
        }
      }

      return res.json({
        status: true,
        data: {
          reg_id: user.reg_id,
          reg_username: user.reg_username,
          reg_email: user.reg_email,
          reg_mpin_exist: !!user.reg_mpin,
          broker_admin: user.broker_admin,
        },
        message: "User has been logged in successfully.",
      });
    }

    const tradingModes = ["SIMULATION-PAPER", "REALTIME-PAPER", "REAL"];
    const userId = user.reg_id;

    const existingCount = await dd_recent_run.count({
      where: {
        user_id: userId,
      },
    });

    if (existingCount < 3) {
      // Insert the trading modes for the user
      for (const mode of tradingModes) {
        // Check if this specific trading mode already exists for the user
        const existingMode = await dd_recent_run.count({
          where: {
            user_id: userId,
            trading_mode: mode,
          },
        });

        if (existingMode === 0) {
          // Insert the trading mode if it doesn't already exist for this user
          await dd_recent_run.create({
            user_id: userId,
            recent_run_id: 0,
            trading_mode: mode,
          });
        }
      }
    } else {
      console.log(
        `User ${userId} already has 3 trading modes. No further inserts allowed.`
      );
    }

    const emailExists = await web_personal.findOne({
      where: { CompanyEmail: user.reg_email },
    });

    if (!emailExists) {
      try {
        await dd_login_audit.create({
          type: "Password Login",
          email: user.reg_email,
        });
      } catch (auditError) {
        console.error("Audit creation failed:", auditError.message);
        return res.status(500).send({
          status: false,
          message: "Internal Server Error",
          error: {
            description: "Failed to create audit log.",
            suggestion: "Please try again later.",
          },
        });
      }
    }
    
    return res.json({
      status: true,
      data: {
        reg_id: user.reg_id,
        reg_username: user.reg_username,
        reg_email: user.reg_email,
        reg_mpin_exist: !!user.reg_mpin,
        reg_account_status: user.reg_account_status,
        broker_admin: user.broker_admin,
      },
      message: "User has been logged in successfully.",
    });
  } catch (error) {
    res.status(500).send({
      status: false,
      message: "Server Error",
      error: {
        description: "An error occurred on the server.",
        suggestion: "Please try again later or contact support for assistance.",
      },
      err: err.message,
    });
  }
}

module.exports = { userLogin, registerUser, generateMpin, validateMpin, googleSignUpAuthenication, googleSignInAuthenication };
