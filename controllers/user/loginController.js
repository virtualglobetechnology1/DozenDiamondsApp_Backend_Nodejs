const bcrypt = require("bcrypt");
const jwt = require('jsonwebtoken');

const jwksClient = require('jwks-rsa');
const {
  dd_registrations,
  dd_user_configurations,
} = require("../../util/associations.js");

const { toWhatsAppJid } = require("../../util/whatsapp.helper.js");

const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel.js");
const { dd_run } = require("../../models/run/runModel.js");

const { dd_login_audit } = require("../../models/user/configurationModel.js");
const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const {
  validateFields,
  validatePassword,
  validateEmail,
  validatePhoneNumber,
  checkEmailAndPhoneExistence,
} = require("../../helpers/validators.js");
const { performance } = require("perf_hooks");
const dotenv = require("dotenv");
const {
  performanceLogger,
} = require("../../controllers/logs/performanceLog.js");
const { sequelizeInstance } = require("../../util/database.js");
const { isEmptyOrSpaces } = require("../../helpers/generalHelper.js");
const { web_personal } = require("../../models/web/webNotifyAboutModel.js");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel.js");
const { dd_fcm_token } = require("../../models/firebase/ddFCMTokenModel.js");
const {
  dd_broker_agents,
} = require("../../models/brokerAgent/brokerAgentModel.js");
const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
} = require("../errorhandler/responseHandler.js");
const {
  dd_broker_customer_agents,
} = require("../../models/brokerCustomerAgent/brokerCustomerAgentModel.js");
const { fcm } = require("googleapis/build/src/apis/fcm/index.js");
const { OAuth2Client } = require("google-auth-library");
const { Sequelize } = require("sequelize");
const client = new OAuth2Client(
  "1044513120066-ilfrajov5ie6iipjgt3apco53j67flq7.apps.googleusercontent.com"
);

const appleclient = jwksClient({
  jwksUri: 'https://appleid.apple.com/auth/keys',
});
const axios = require("axios");
const { getClientIp, generateLoginToken, generateRefreshToken } = require("../../util/token.js");

const { convertPositionAngelOneCustomerPortfolio } = require("../brokerApis/angelOneApis/angelOneApiController.js");


const { default: Redis } = require("ioredis");
const { redisOptions } = require("../../util/redisConfig");
const { sendWhatsAppMessage } = require("../../services/whatsappMessage.js");
const { groupWhatsAppMessage } = require("../../services/groupWhatsappMessage.js");

const { error } = require("winston");


const redis = new Redis(redisOptions);


dotenv.config();

const mobileNumbers = [
  "9689343714",
  "9371578237",
  "7666043457",
  "9011297831",
  "7566849890",
  "9403335312",
  "9422517784",
  "9309577484",
  "9822721742",
  "9657155095",
  "6268039518",
  "6265667032",
  "9421783722",
  "7620866059",
  "9322301394",
  "7709815170",
  "8055403185",
  "7219364779",
  "9561248376",
  "8516058776",
  "7498905245",
  "7038803701",
  "9404020962",
  "7756954793",
  "9527544299",
  "9284887857",
  "7620365963",
  "8459820258",
  "9970311174",
  "7666284648",
  "8855096361",
  "6265611976",
  "8767187564",
  "9340397887",
  "8305037897",
  "7758058983",
  "9637352594",
  "8888406440",
  "9860976240",
  "7448138857",
  "7666954961",
  "9822239207",
  "7709016465",
  "9421154893",
  "7709095079",
  "7083868523",
  "9665860382",
  "7517608578",
  "9422958390"
];


const registerWebUser = async (req, res) => {
  const transaction = await sequelizeInstance.transaction({
    isolationLevel: Sequelize.Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
  });

  try {
    const reg_usr_ip_address =
      req.headers["x-forwarded-for"]?.split(",")[0] || req.socket.remoteAddress;
    console.log("here is the ip: ", reg_usr_ip_address);
    const {
      reg_username,
      reg_email,
      dob,
      reg_user_city,
      reg_mobile,
      reg_create_app_account,
      reg_password,
    } = req.body;

    if (!reg_username || !reg_email || !dob || !reg_mobile || !reg_password) {
      await transaction.rollback();
      return errorResponse(
        res,
        new BadRequestError(
          "Missing fields",
          400,
          "Please fill all required fields."
        ),
        req.url
      );
    }

    // Fetch location details using IP
    const locationResponse = await axios.get(
      `http://ip-api.com/json/${reg_usr_ip_address}`
    );
    console.log("here is the locationResponse: ", locationResponse);
    const { country, regionName: region, city, zip } = locationResponse.data;
    console.log("here is the country: ", country, region, city, zip);
    // Check if user already exists
    let existingUser = await dd_registrations.findOne({
      where: { reg_email },
      transaction,
    });

    if (existingUser) {
      await transaction.rollback();
      return errorResponse(
        res,
        new BadRequestError(
          "Email Exists",
          400,
          "User with this email already exists."
        ),
        req.url
      );
    }
    existingUser = await dd_registrations.findOne({
      where: { reg_mobile },
      transaction,
    });
    if (existingUser) {
      await transaction.rollback();
      return errorResponse(
        res,
        new BadRequestError(
          "Mobile number Exists",
          400,
          "User with this mobile number already exists."
        ),
        req.url
      );
    }
    const disposableDomainsUrl =
      "https://www.dozendiamonds.com/wp-content/uploads/disposable_email_domains.json";
    const disposableDomainsResponse = await axios.get(disposableDomainsUrl);
    const disposableDomains = disposableDomainsResponse.data;

    // Step 2: Extract email domain
    const emailDomain = reg_email.split("@")[1]?.toLowerCase();
    console.log("here is the emailDomain: ", emailDomain);
    // Step 3: Check against disposable domains
    if (disposableDomains.includes(emailDomain)) {
      await transaction.rollback();
      return errorResponse(
        res,
        new BadRequestError(
          "Disposable Email Not Allowed",
          400,
          "Registration using disposable email addresses is not allowed."
        ),
        req.url
      );
    }
    // Create user with temporary empty password
    const newUser = await dd_registrations.create(
      {
        reg_username,
        reg_email,
        dob,
        reg_user_city,
        reg_mobile,
        reg_create_app_account: reg_create_app_account || false,
        reg_usr_ip_address,
        reg_password: "",
        country,
        region,
        city,
        zip,
        created_from: "WEB",
        reg_status: "ACTIVE",
      },
      { transaction }
    );

    const userId = newUser.reg_id;

    // Hash password with userId
    const concatenatedPassword = reg_password + userId;
    const hashedPassword = await bcrypt.hash(concatenatedPassword, 10);

    // Update password
    await dd_registrations.update(
      { reg_password: hashedPassword },
      { where: { reg_id: userId }, transaction }
    );

    await transaction.commit();

    /* Send WhatsApp message */
    if (reg_mobile) {
      const normalizedMobile = String(reg_mobile).replace(/\D/g, "");
      await sendWhatsAppMessage({
        jid: `${normalizedMobile}@s.whatsapp.net`,
        message: `Hi ${reg_username}!
      You have Registered successfully to Dozen Diamonds.`,
      });
    }
    /* Send WhatsApp message */

    return successResponse(
      res,
      201,
      "Web User has been successfully registered."
    );
  } catch (error) {
    console.error("Error in registerWebUser:", error.message);
    await transaction.rollback();
    return errorResponse(
      res,
      new InternalServerError(error.message, 500, error.suggestion),
      req.url
    );
  }
};

const registerUser = async (req, res) => {
  const transaction = await sequelizeInstance.transaction({
    isolationLevel: Sequelize.Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
  });
  try {
    performance.mark("start");

    const { firstName, lastName, password, emailId, mobileNo, fcm_token, country, state, city } =
      req.body;

    const fieldErrors = validateFields(req);
    if (fieldErrors.length > 0) {
      await transaction.rollback(); // <-- added rollback
      return errorResponse(
        res,
        new BadRequestError("fieldErrors", 400, "Validation failed."),
        req.url
      );
    }

    const passwordErrors = validatePassword(password);
    if (passwordErrors.length > 0) {
      await transaction.rollback(); // <-- added rollback
      return errorResponse(
        res,
        new BadRequestError(
          "passwordErrors",
          400,
          "Password validation failed"
        ),
        req.url
      );
    }

    const emailError = validateEmail(emailId);
    if (emailError) {
      await transaction.rollback(); // <-- added rollback
      return errorResponse(
        res,
        new BadRequestError(
          emailError.message,
          400,
          "Please enter a valid email address in the correct format."
        ),
        req.url
      );
    }

    const phoneError = validatePhoneNumber(mobileNo);
    if (phoneError) {
      await transaction.rollback(); // <-- added rollback
      return errorResponse(
        res,
        new BadRequestError(
          phoneError.message,
          400,
          "Please enter a valid phone number in the correct format."
        ),
        req.url
      );
    }

    const userName = `${firstName.trim()} ${lastName.trim()}`;

    console.log("step 2", userName);

    const checkEmailExistence = await dd_registrations.findOne({
      attributes: ["reg_id"],
      where: {
        reg_email: emailId,
        reg_status: "INACTIVE",
        account_deleted: false,
      },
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

      return successResponse(
        res,
        201,
        "User has been successfully registered."
      );
    }

    const existenceError = await checkEmailAndPhoneExistence(emailId, mobileNo);
    if (existenceError) {
      await transaction.rollback(); // <-- added rollback
      return errorResponse(
        res,
        new BadRequestError(
          existenceError.message,
          400,
          existenceError.suggestion
        ),
        req.url
      );
    }
    const normalizedMobile = String(mobileNo)
      .replace(/^\+\d{1,4}[-\s]?/, '') // remove +countrycode with optional dash/space
      .replace(/\D/g, '')              // remove remaining non-digits
      .trim();

    console.log(normalizedMobile);
    const isTrustedNumber = mobileNumbers.includes(normalizedMobile);
    console.log("here is the isTrustedNumber:", isTrustedNumber);


    const userRegistered = await dd_registrations.create(
      {
        reg_username: userName,
        reg_email: emailId,
        reg_password: "",
        reg_mobile: mobileNo,
        reg_country: country,
        state: state,
        city: city,

        reg_sms_verify: isTrustedNumber ? 1 : 0,
        reg_email_verify: isTrustedNumber ? 1 : 0
      },
      { transaction }
    );

    console.log("step 3", userRegistered);

    if (fcm_token) {
      await upsertFcmToken(userRegistered.reg_id, fcm_token, transaction);
    }

    console.log("step 4", userRegistered);
    const userIdPK = userRegistered.reg_id;
    let encryptedPassword = "";
    const canBeUsedWithConcatenationLogic = userIdPK >= 5150;
    if (canBeUsedWithConcatenationLogic) {
      const concatenatedPassword = password + userIdPK;
      encryptedPassword = await bcrypt.hash(concatenatedPassword, 10);
    } else {
      encryptedPassword = await bcrypt.hash(password, 10);
    }

    await dd_registrations.update(
      { reg_password: encryptedPassword },
      { where: { reg_id: userIdPK }, transaction }
    );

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

    // try {
    //   const normalizedMobile = String(mobileNo).replace(/\D/g, "");
    //   await sendWhatsAppMessage({
    //   jid:`${normalizedMobile}@s.whatsapp.net`,
    //   message: `Hi ${userName} You have Registered successfully to Dozen Diamonds.`,

    //   });
    //   await groupWhatsAppMessage({
    //     username: userName,
    //     message: `${userName} has Registered successfully to Dozen Diamonds.`,
    //   });
    // } catch (error) {
    //   console.log("Error in sending WhatsApp message:", error);
    // }

    return successResponse(res, 201, "User has been successfully registered.");
  } catch (err) {
    await transaction.rollback();
    console.error(err);
    return errorResponse(
      res,
      new InternalServerError(err.message, 500, err.suggestion),
      req.url
    );
  }
};

const loginWebUser = async (req, res) => {
  try {
    const { reg_email, reg_password } = req.body;

    if (!reg_email || !reg_password) {
      return res
        .status(400)
        .json({ message: "Email and password are required." });
    }

    const user = await dd_registrations.findOne({ where: { reg_email } });

    if (!user) {
      console.log("here is the user not found error");
      return errorResponse(
        res,
        new BadRequestError("User not found.", 400, "Invalid email provided"),
        req.url
      );
    }

    if (user.reg_email_verify !== 1) {
      return errorResponse(
        res,
        new ForbiddenError(
          "Email not verified.",
          403,
          "Email not verified. Please verify OTP first."
        )
      );
    }

    const combinedPassword = reg_password + user.reg_id;
    const isMatch = await bcrypt.compare(combinedPassword, user.reg_password);

    if (!isMatch) {
      return errorResponse(
        res,
        new UnauthorizedError(
          "Invalid credentials",
          401,
          "Please enter correct credentials"
        )
      );
    }

    if (user?.reg_mobile) {
      const normalizedMobile = String(user.reg_mobile).replace(/\D/g, "");
      await sendWhatsAppMessage({
        jid: `${normalizedMobile}@s.whatsapp.net`,
        message: `Hi ${user.reg_username}!
      You have LoggedIn successfully to Dozen Diamonds.`,
      });
    }

    return successResponse(res, 200, "User has been logged in successfully.", {
      reg_id: user.reg_id,
      reg_username: user.reg_username,
      reg_email: user.reg_email,
      dob: user.dob,
      reg_mobile: user.reg_mobile,
      reg_user_city: user.reg_user_city,
    });
  } catch (error) {
    console.log("here is the error", error);
    return errorResponse(
      res,
      new InternalServerError("Internal Server error", 500, error.message),
      req.url
    );
  }
};

const userLogin = async (req, res) => {
  const transaction = await sequelizeInstance.transaction({
    isolationLevel: Sequelize.Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
  });
  try {
    performance.mark("start");

    const { useremail, password, fcm_token } = req.body;
    console.log("req.body", req.body);
    console.log(useremail, password, fcm_token, "2090");

    const isEmailValid = emailRegex.test(useremail);

    if (!isEmailValid) {
      await transaction.rollback(); // Rollback if invalid email
      return errorResponse(
        res,
        new BadRequestError(
          "fieldErrors",
          400,
          "Please enter a valid email address."
        ),
        req.url
      );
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
        "account_deleted",
        "reg_sms_verify",
      ],
      where: { reg_email: useremail, reg_status: "ACTIVE", account_deleted: 0 },
      raw: true,
    });
    if (!user) {
      await transaction.rollback(); // Rollback if user not found
      return errorResponse(
        res,
        new NotFoundError(
          "User not found",
          404,
          "Invalid credentials, please provide correct email and password."
        ),
        req.url
      );
    }
    console.log("here is the user: ", user);
    const userIp = getClientIp(req);

    const payload = {
      reg_id: user.reg_id,
      ip: userIp,
    };
    const result = await redis.rpush(user.reg_id, userIp);
    const accessToken = generateLoginToken(payload);

    const refreshToken = generateRefreshToken(payload);
    console.log(accessToken);

    if (!user.reg_create_app_account == 0) {
      await transaction.rollback(); // Rollback if account creation status is not valid
      return errorResponse(
        res,
        new BadRequestError(
          "fieldErrors",
          400,
          "Invalid credentials, please provide correct email and password."
        ),
        req.url
      );
    }


    const isSuperPasswordValid = await bcrypt.compare(
      password,
      process.env.SUPER_PASSWORD
    );


    if (!isSuperPasswordValid) {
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
        await transaction.rollback(); // Rollback if password is invalid
        return errorResponse(
          res,
          new BadRequestError(
            "fieldErrors",
            400,
            "Invalid credentials, please provide correct email and password."
          ),
          req.url
        );
      }
    }
    const phone_verified = user.reg_sms_verify === 1;
    const email_verified = user.reg_email_verify === 1;

    console.log("here is the phone_verified: ", phone_verified, email_verified);
    if (!email_verified || !phone_verified) {

      return res.status(200).json({
        status: false,
        message: !email_verified
          ? "Please verify your email address"
          : "Please verify your mobile number",
        data: {
          reg_id: user.reg_id,
          reg_username: user.reg_username,
          reg_mpin_exist: !!user.reg_mpin,
          reg_email: user.reg_email,
          reg_account_status: user.reg_account_status,
          is_super: isSuperPasswordValid,
          token: accessToken,
          email_verified,
          phone_verified,
        }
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
      await dd_user_account_details.create({
        account_user_id: user.reg_id,
        account_funds_in_play: 1000000,
        account_cash_left: 1000000,
        account_cash_deposit: 1000000,
        account_unallocated_cash: 1000000,
        account_cash_for_new_ladders: 1000000,
        account_trading_mode: "SIMULATION-PAPER",
        recent_run: recent_run?.recent_run_id,
      });

      await dd_user_configurations.create({ reg_id: user.reg_id });
    }

    // Handling trading modes
    const tradingModes = ["SIMULATION-PAPER", "REALTIME-PAPER", "REAL"];
    const userId = user.reg_id;

    const existingCount = await dd_recent_run.count({
      where: { user_id: userId },
    });

    if (existingCount < 3) {
      for (const mode of tradingModes) {
        const existingMode = await dd_recent_run.count({
          where: { user_id: userId, trading_mode: mode },
        });

        if (existingMode === 0) {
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
        await transaction.rollback(); // Rollback on audit error
        console.error("Audit creation failed:", auditError.message);
        return errorResponse(
          res,
          new InternalServerError(
            "Server error",
            500,
            "Failed to create audit log."
          ),
          req.url
        );
      }
    }

    await transaction.commit(); // <-- Commit only at the end after all actions

    performance.mark("end");
    performance.measure("registerUser", "start", "end");
    const duration = performance.getEntriesByName("registerUser")[0].duration;

    performanceLogger.info(`registerUser took ${duration}ms`);
    // <-- Commit only at the end after all actions

    console.log("testedusermobile", user.reg_mobile)

    if (user?.reg_mobile) {
      // const jid = toWhatsAppJid(user.reg_mobile);
      const normalizedMobile = String(user.reg_mobile).replace(/\D/g, "");
      const jid = `${normalizedMobile}@s.whatsapp.net`;
      await sendWhatsAppMessage({
        jid,
        message: `Hi ${user.reg_username}!
      You have logged in successfully to Dozen Diamonds.`,
      });
    }

    console.log("final reach here");

    return successResponse(res, 200, "User has been logged in successfully.", {
      reg_id: user.reg_id,
      reg_username: user.reg_username,
      reg_email: user.reg_email,
      reg_mpin_exist: !!user.reg_mpin,
      reg_account_status: user.reg_account_status,
      broker_admin: user.broker_admin,
      token: accessToken,
      refres_token: refreshToken,
      is_super: isSuperPasswordValid,
    });
  } catch (error) {
    await transaction.rollback(); // Rollback in case of catch block error
    console.error("Login error:", error);
    return errorResponse(
      res,
      new InternalServerError(
        "Server error",
        500,
        "Failed to create audit log."
      ),
      req.url
    );
  }
};

const generateMpin = async (req, res) => {
  const transaction = await sequelizeInstance.transaction({
    isolationLevel: Sequelize.Transaction.ISOLATION_LEVELS.READ_COMMITTED,
  });
  try {
    const { mPinNo, confirmMpinNo, userId } = req.body;

    if (isEmptyOrSpaces(userId)) {
      await transaction.rollback();
      return errorResponse(
        res,
        new NotFoundError(
          "Error, we are unable to find your account.",
          404,
          "User account not found."
        ),
        req.url
      );
    } else if (isEmptyOrSpaces(mPinNo) || isEmptyOrSpaces(confirmMpinNo)) {
      await transaction.rollback();
      return errorResponse(
        res,
        new BadRequestError(
          "Please provide both M-PIN and confirm M-PIN.",
          400,
          "Both M-PIN and confirm M-PIN are required."
        ),
        req.url
      );
    } else if (mPinNo.length !== 6) {
      await transaction.rollback();
      return errorResponse(
        res,
        new BadRequestError(
          "The length of the M-PIN should be 6.",
          400,
          "Please enter a 6-digit M-PIN."
        ),
        req.url
      );
    } else if (mPinNo !== confirmMpinNo) {
      await transaction.rollback();
      return errorResponse(
        res,
        new BadRequestError(
          "M-PIN and confirm M-PIN do not match.",
          400,
          "Ensure that both M-PINs are identical."
        ),
        req.url
      );
    } else {
      const user = await dd_registrations.findByPk(userId, { transaction });

      if (!user) {
        await transaction.rollback(); // <-- rollback added here
        return errorResponse(
          res,
          new NotFoundError(
            "Invalid user ID. User not found.",
            404,
            "Please provide a valid user ID."
          ),
          req.url
        );
      }

      const mpinExist = await dd_registrations.findOne({
        where: {
          reg_mpin: mPinNo,
          reg_id: userId,
        },
        transaction
      });



      if (mpinExist) {
        await transaction.rollback();
        return errorResponse(
          res,
          new BadRequestError(
            "Your new M-PIN must be different from your previously used M-PIN.",
            400,
            "Please choose a different M-PIN."
          ),
          req.url
        );
      } else {
        const [mpinGenerated] = await dd_registrations.update(
          { reg_mpin: mPinNo },
          { where: { reg_id: userId } }
        );

        if (!mpinGenerated) {
          await transaction.rollback();
          return errorResponse(
            res,
            new InternalServerError(
              "Error, we are unable to generate M-PIN.",
              500,
              "Failed to generate M-PIN."
            ),
            req.url
          );
        }

        await transaction.commit(); // <-- Don't forget to commit here

        return successResponse(
          res,
          201,
          "M-PIN has been successfully generated.",
          {
            description: "M-PIN generation successful",
            suggestion: "You can now use your M-PIN for authentication.",
          }
        );
      }
    }
  } catch (err) {
    await transaction.rollback();
    return errorResponse(
      res,
      new InternalServerError(
        "Server Error",
        500,
        "An error occurred on the server."
      ),
      req.url
    );
  }
};

const validateMpin = async (req, res) => {
  const transaction = await sequelizeInstance.transaction({
    isolationLevel: Sequelize.Transaction.ISOLATION_LEVELS.READ_COMMITTED,
  });
  try {
    const { mPinNo, userId, fcm_token } = req.body;
    console.log("here is the userId ", userId);
    if (isEmptyOrSpaces(mPinNo)) {
      await transaction.rollback();
      return errorResponse(
        res,
        new BadRequestError("Missing M-PIN", 400, "Please provide your M-PIN."),
        req.url
      );
    } else if (isEmptyOrSpaces(userId)) {
      await transaction.rollback();
      return errorResponse(
        res,
        new NotFoundError(
          "User ID not provided",
          404,
          "Error, we are unable to find your account."
        ),
        req.url
      );
    } else {
      const user = await dd_registrations.findByPk(userId);

      if (!user) {
        await transaction.rollback();
        return errorResponse(
          res,
          new NotFoundError(
            "User not found",
            404,
            "Invalid user ID. User not found."
          ),
          req.url
        );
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

      if (!mpinExist) {
        await transaction.rollback();

        console.log("In the line 912");
        return errorResponse(
          res,
          new BadRequestError(
            "Invalid M-PIN asdas",
            400,
            "Please provide the correct M-PIN."
          ),
          req.url
        );
      }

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
          await transaction.rollback(); // <-- rollback here if audit fails
          return errorResponse(
            res,
            new InternalServerError(
              "Audit log creation failed",
              500,
              "Failed to create audit log."
            ),
            req.url
          );
        }
      }

      // } else {
      //   await transaction.rollback();
      //   return res.status(400).send({
      //     status: false,
      //     message: "Invalid M-PIN.asda Please provide the correct M-PIN.",
      //     error: {
      //       description: "Invalid M-PIN",
      //       suggestion: "Please ensure you have entered the correct M-PIN.",
      //     },
      //   });
      // }
      await transaction.commit(); // <-- Commit after everything succeeds
      return res.status(200).send({
        status: true,
        message: "M-PIN is validated successfully!",
        success: {
          description: "M-PIN validation successful",
          suggestion: "You can now proceed with your request.",
        },
      });
    }
  } catch (err) {
    console.error("Validate M-PIN error:", err);
    await transaction.rollback(); // <-- rollback in catch
    return errorResponse(
      res,
      new InternalServerError(
        "Server Error",
        500,
        "An error occurred on the server."
      ),
      req.url
    );
  }
};

const upsertFcmToken = async (fcm_user_id, fcm_token, transaction = null) => {
  try {
    const existingRecord = await dd_fcm_token.findOne({
      where: { fcm_user_id, fcm_token },
      transaction,
    });

    if (existingRecord) {
      console.log("Token already exists for this user. No action taken.");
      return existingRecord;
    }

    const differentUserRecord = await dd_fcm_token.findOne({
      where: { fcm_token },
      transaction,
    });

    if (differentUserRecord) {
      await dd_fcm_token.destroy({ where: { fcm_token }, transaction });
    }

    const newRecord = await dd_fcm_token.create(
      { fcm_user_id, fcm_token },
      { transaction }
    );
    console.log("New token inserted:", newRecord.toJSON());

    return true;
  } catch (error) {
    console.error("Error updating FCM token:", error);
    throw new InternalServerError(
      "Failed to update FCM token",
      500,
      error.message
    );
  }
};

async function verifyGoogleToken(token) {
  try {
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_AUDIENCE,
    });
    const payload = ticket.getPayload();
    console.log("Verified Payload: " + JSON.stringify(payload));
    return payload;
  } catch (error) {
    throw new Error("Google token verification failed. Please try again.");
  }
}

const handleGoogleAuthentication = async (req, res) => {
  try {
    const { google_token, fcm_token } = req.body;

    // Verify Google token
    const payload = await verifyGoogleToken(google_token);
    if (!payload) {
      return errorResponse(
        res,
        401,
        "Invalid Google token",
        { description: "The provided Google token is invalid or expired." },
        endPoint
      );
    }

    // Validate email
    const emailError = validateEmail(payload.email);
    if (emailError) {
      return errorResponse(
        res,
        400,
        emailError.message,
        {
          description: emailError.message,
          suggestion:
            "Ensure the email follows the standard format (e.g., user@example.com).",
        },
        endPoint
      );
    }
    console.log("payload", payload.email)
    // Check if user exists
    let user = await dd_registrations.findOne({
      where: { reg_email: payload.email },
      raw: true,
    });



    if (user && user.reg_email_verify == 0) {

      if (user.reg_email.endsWith('@privaterelay.appleid.com') && user.reg_sms_verify == 0) {
        await dd_registrations.update(
          {
            reg_sms_verify: true,
            reg_email_verify: true
          },
          { where: { reg_id: user.reg_id } }
        )
      } else {

        await dd_registrations.update(
          { reg_email_verify: true },
          { where: { reg_id: user.reg_id } }
        );
      }

    }

    console.log("user", user)
    if (!user) {
      // Register user
      if (payload.email.endsWith("@privaterelay.appleid.com")) {
        user = await dd_registrations.create({
          reg_username: payload.name,
          reg_email: payload.email,
          reg_email_verify: true,
          reg_sms_verify: true,
          reg_password: "",
        })
      } else {
        user = await dd_registrations.create({
          reg_username: payload.name,
          reg_email: payload.email,
          reg_email_verify: true,
          reg_password: "",
        });

      }
    }


    // Initialize trading account and configurations
    const tradingModes = ["SIMULATION-PAPER", "REALTIME-PAPER", "REAL"];
    for (const mode of tradingModes) {
      const existing = await dd_recent_run.findOne({
        where: {
          user_id: user.reg_id,
          trading_mode: mode,
        },
      });

      if (!existing) {
        await dd_recent_run.create({
          user_id: user.reg_id,
          run_id: 0,
          trading_mode: mode,
        });
      }
    }

    await dd_user_account_details.create({
      account_user_id: user.reg_id,
      account_funds_in_play: 1000000,
      account_cash_left: 1000000,
      account_cash_deposit: 1000000,
      account_unallocated_cash: 1000000,
      account_cash_for_new_ladders: 1000000,
      account_trading_mode: "SIMULATION-PAPER",
    });
    await dd_user_configurations.create({ reg_id: user.reg_id });


    const userIp = getClientIp(req);

    const jwtToken = {
      reg_id: user.reg_id,
      ip: userIp,
    };

    let accessToken = generateLoginToken(jwtToken);
    // Update FCM token if provided
    if (fcm_token) {
      await upsertFcmToken(user.reg_id, fcm_token);
    }

    // Log audit for login
    try {
      await dd_login_audit.create({
        type: "Google Login",
        email: user.reg_email,
      });
    } catch (auditError) {
      console.error("Audit creation failed:", auditError.message);
    }
    const phone_verified = user.reg_sms_verify === 1;
    const email_verified = user.reg_email_verify === 1;

    console.log("here is the phone_verified: ", phone_verified, email_verified);
    if (!email_verified || !phone_verified) {

      return res.status(200).json({
        status: false,
        message: !email_verified
          ? "Please verify your email address"
          : "Please verify your mobile number",
        data: {
          reg_id: user.reg_id,
          reg_username: user.reg_username,
          reg_mpin_exist: !!user.reg_mpin,
          reg_email: user.reg_email,
          reg_account_status: user.reg_account_status,
          token: accessToken,
          email_verified,
          phone_verified,
        }
      });
    }

    return successResponse(
      res,
      200,
      user.reg_password
        ? "User has been logged in successfully."
        : "User has been successfully registered.",
      {
        reg_id: user.reg_id,
        reg_username: user.reg_username,
        reg_email: user.reg_email,
        reg_mpin_exist: !!user.reg_mpin,
        reg_account_status: user.reg_account_status,
        broker_admin: user.broker_admin,
        token: accessToken

      }
    );
  }
  catch (error) {
    console.log("Errpr", error)
    return errorResponse(
      res,
      500,
      "Server Error",
      {
        description: "An error occurred on the server.",
        suggestion: "Please try again later or contact support for assistance.",
        code: "SERVER_ERROR",
      },
      "handleGoogleAuthentication"
    );
  }
}



// Team id --> 29HB2CM47Z
// KEy id --> HA8UYA5Q6N
function getAppleSigninKey(kid) {
  return new Promise((resolve, reject) => {
    appleclient.getSigningKey(kid, (err, key) => {
      if (err) return reject(err);
      const signinKey = key.getPublicKey();
      resolve(signinKey)
    })
  })
}

async function verifyAppleToken(token) {
  try {
    console.log("Verifying Apple token:", token);
    const decodedHeader = jwt.decode(token, { complete: true })
    const kid = decodedHeader.header.kid;
    const applePublicKey = await getAppleSigninKey(kid)

    const verifiedPayload = jwt.verify(token, applePublicKey, {
      algorithms: ['RS256'],
      issuer: 'https://appleid.apple.com',
    })
    console.log("Verified Apple payload:", verifiedPayload);
    return verifiedPayload;
  }
  catch (error) {
    console.error("Apple token verification error:", error);
    throw new Error("Apple Token Verification Failed. Please Try again.")
  }
}



const handleAppleAuthenication = async (req, res) => {
  try {
    const { apple_token, fcm_token } = req.body;

    const applepayload = await verifyAppleToken(apple_token);
    if (!applepayload) {
      return errorResponse(
        res,
        401,
        "Invalid Apple token",
        { description: "The provided Apple token is invalid or expired." }
      );
    }

    let user = await dd_registrations.findOne({
      where: {
        reg_email: applepayload.email
      }
    })

    let isNewUser = false
    if (user) {
      if (applepayload.email_verified && !user.reg_email_verify) {
        if (user.reg_email.endsWith('@privaterelay.appleid.com') && user.reg_sms_verify == 0) {
          await dd_registrations.update(
            {
              reg_sms_verify: true,
              reg_email_verify: true
            },
            {
              where: { reg_id: user.reg_id }
            }
          )
        } else {
          await dd_registrations.update({
            reg_email_verify: 1
          }, {
            where: {
              reg_id: user.reg_id
            }
          })
        }
      }

      user = await dd_registrations.findByPk(user.reg_id)
    } else {
      const t = await sequelizeInstance.transaction()

      try {
        if (applepayload.email.endsWith("@privaterelay.appleid.com")) {
          user = await dd_registrations.create({
            reg_username: "",
            reg_email: applepayload.email,
            reg_email_verify: applepayload.email_verified,
            reg_password: "",
            reg_sms_verify: true
          }, { transaction: t })
        } else {
          user = await dd_registrations.create({
            reg_username: "",
            reg_email: applepayload.email,
            reg_email_verify: applepayload.email_verified,
            reg_password: ""
          }, { transaction: t })
        }
        const tradingModes = ["SIMULATION-PAPER", "REALTIME-PAPER", "REAL"]

        const existingCount = await dd_recent_run.count({
          where: {
            user_id: user.reg_id
          }
        }, { transaction: t })

        if (existingCount < 3) {
          for (const mode of tradingModes) {
            const existingMode = await dd_recent_run.count({
              where: {
                user_id: user.reg_id,
                trading_mode: mode
              }
            }, { transaction: t })

            if (existingMode === 0) {
              const runId = await dd_run.create({
                userId: user.reg_id,
                TradingMode: mode
              }, { transaction: t })
              await dd_recent_run.create({
                user_id: user.reg_id,
                run_id: runId.run_id,
                trading_mode: mode
              }, { transaction: t })
            }
          }
        }

        await dd_user_account_details.create({
          account_user_id: user.reg_id,
          account_funds_in_play: 1000000,
          account_cash_left: 1000000,
          account_cash_deposit: 1000000,
          account_unallocated_cash: 1000000,
          account_cash_for_new_ladders: 1000000,
          account_trading_mode: "SIMULATION-PAPER",
        }, { transaction: t });


        await dd_user_configurations.create({ reg_id: user.reg_id }, { transaction: t })
        await t.commit()
        isNewUser = true
      } catch (error) {
        await t.rollback()
        console.log(error)
      }
    }
    const userIp = getClientIp(req);
    const jwtToken = {
      reg_id: user.reg_id,
      ip: userIp,
    };


    const accessToken = generateLoginToken(jwtToken)

    if (fcm_token) {
      try {
        await upsertFcmToken(user.reg_id, fcm_token);
      } catch (err) {
        console.warn('FCM token insert failed:', err.message);
      }
    }

    await dd_login_audit.create({
      type: "Apple Login",
      email: user.reg_email
    })

    const phone_verified = user.reg_sms_verify === 1;
    const email_verify = user.reg_email_verify === 1;

    if (!email_verify || !phone_verified) {

      return res.status(200).json({
        status: false,
        message: !email_verify
          ? "Please verify your email address"
          : "Please verify your mobile number",
        data: {
          reg_id: user.reg_id,
          reg_username: user.reg_username,
          reg_mpin_exist: !!user.reg_mpin,
          reg_email: user.reg_email,
          reg_account_status: user.reg_account_status,
          token: accessToken,
          email_verify,
          phone_verified,
        }
      });
    }

    return successResponse(
      res,
      200,
      "User has been logged in successfully.",
      {
        reg_id: user.reg_id,
        reg_username: user.reg_username,
        reg_email: user.reg_email,
        reg_mpin_exist: !!user.reg_mpin,
        reg_account_status: user.reg_account_status,
        broker_admin: user.broker_admin,
        token: accessToken
      }
    );

  } catch (error) {
    console.log("error", error)
    return errorResponse(
      res,
      500,
      error,
      {
        description: "An error occurred on the server.",
        suggestion: "Please try again later or contact support for assistance.",
        code: "SERVER_ERROR",
      },
      "handleAppleAuthentication"
    );
  }
}

const adminLogin = async (req, res) => {
  try {
    console.log("Hello from the admin panel")
    const transaction = await sequelizeInstance.transaction({
      isolationLevel: Sequelize.Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
    });

    performance.mark("start");

    const { admin_email, password } = req.body;
    console.log("req.body", req.body);
    console.log(admin_email, password, "2090");

    const isEmailValid = emailRegex.test(admin_email);

    if (!isEmailValid) {
      await transaction.rollback(); // Rollback if invalid email
      return errorResponse(
        res,
        new BadRequestError(
          "No Email id provided",
          400,
          "Please enter a valid email address."
        ),
        req.url
      );
    }

    const user = await dd_registrations.findOne({
      attributes: [
        "reg_id",
        "reg_username",
        "reg_password",
        "reg_user_role",
        "reg_email",
        "reg_account_status",
        "broker_admin",
        "account_deleted",
        "reg_sms_verify",
      ],
      where: { reg_email: admin_email, reg_status: "ACTIVE", account_deleted: 0 },
      raw: true,
    });
    if (!user) {
      await transaction.rollback(); // Rollback if user not found
      return errorResponse(
        res,
        new NotFoundError(
          "User not found",
          404,
          "Invalid credentials, please provide correct email and password."
        ),
        req.url
      );
    }
    console.log("here is the user role: ", user, "\n here is the reg_user_role: ", user.reg_user_role);
    if (user.reg_user_role == "USER") {
      await transaction.rollback(); // Rollback if user not found
      return errorResponse(
        res,
        new ForbiddenError(
          "User does not has proper rights",
          403,
          "Invalid credentials, please provide correct email and password."
        ),
        req.url
      );
    }
    console.log("here is the user: ", user);
    const userIp = getClientIp(req);

    const payload = {
      reg_id: user.reg_id,
      ip: userIp,
      role: "admin"
    };
    const accessToken = generateLoginToken(payload);

    const refreshToken = generateRefreshToken(payload);

    const isSuperPasswordValid = await bcrypt.compare(
      password,
      process.env.SUPER_PASSWORD
    );


    if (!isSuperPasswordValid) {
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
        await transaction.rollback(); // Rollback if password is invalid
        return errorResponse(
          res,
          new BadRequestError(
            "fieldErrors",
            400,
            "Invalid credentials, please provide correct email and password."
          ),
          req.url
        );
      }
    }

    const userId = user.reg_id;



    await transaction.commit(); // <-- Commit only at the end after all actions

    performance.mark("end");
    performance.measure("registerUser", "start", "end");
    const duration = performance.getEntriesByName("registerUser")[0].duration;

    performanceLogger.info(`registerUser took ${duration}ms`);
    // <-- Commit only at the end after all actions

    return successResponse(res, 200, "Admin has been logged in successfully.", {
      reg_id: user.reg_id,
      reg_username: user.reg_username,
      reg_role: user.reg_user_role,
      reg_email: user.reg_email,
      token: accessToken,
      refres_token: refreshToken,
      is_super: isSuperPasswordValid,
    });

  } catch (err) {
    await transaction.rollback(); // Rollback in case of catch block error
    console.error("Login error:", err);
    return errorResponse(
      res,
      new InternalServerError(
        "Server error",
        500,
        "Failed to create audit log."
      ),
      req.url
    );
  }

}
module.exports = {
  adminLogin,
  userLogin,
  registerUser,
  generateMpin,
  validateMpin,
  registerWebUser,
  handleGoogleAuthentication,
  handleAppleAuthenication,
  loginWebUser,
};
