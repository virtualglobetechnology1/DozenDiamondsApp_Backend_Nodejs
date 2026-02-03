
const { dd_registrations } = require('../util/associations');
const { isEmptyOrSpaces } = require("./generalHelper");
const phoneUtil =
    require("google-libphonenumber").PhoneNumberUtil.getInstance();
const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]{2,}\.[a-zA-Z]{2,}$/;

const passRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[A-Z])(?=.*[!@#$%^&*()\-_=+{};:,<.>]).{8,}$/;
const passRegexLwChar = /^(?=.*[a-z])/;
const passRegexUpChar = /^(?=.*[A-Z])/;
const passRegexDiChar = /^(?=.*\d)/;
const passRegexSpChar = /^(?=.*[!@#$%^&*()\-_=+{};:,<.>])/;
const passRegexLgChar = /^[A-Za-z\d@$!%*?&].{7,}/;

const validateFields = (req) => {
    const { firstName, lastName, password, emailId, mobileNo, confirmPassword } = req.body;
    let errors = [];

    if (isEmptyOrSpaces(firstName)) errors.push({ field: 'firstName', message: "Please provide first name." });
    if (isEmptyOrSpaces(lastName)) errors.push({ field: 'lastName', message: "Please provide last name." });
    if (isEmptyOrSpaces(password)) errors.push({ field: 'password', message: "Please provide password." });
    if (isEmptyOrSpaces(emailId)) errors.push({ field: 'emailId', message: "Please provide email address." });
    if (isEmptyOrSpaces(mobileNo)) errors.push({ field: 'mobileNo', message: "Please provide mobile number." });
    if (password !== confirmPassword) errors.push({ field: 'confirmPassword', message: "Password and confirm password do not match." });

    return errors;
};

const validatePassword = (password) => {
    let errors = [];

    if (!passRegexLgChar.test(password)) errors.push({ message: "Password must be minimum 8 characters long." });
    if (!passRegexLwChar.test(password)) errors.push({ message: "Password must contain at least one lowercase letter." });
    if (!passRegexUpChar.test(password)) errors.push({ message: "Password must contain at least one uppercase letter." });
    if (!passRegexDiChar.test(password)) errors.push({ message: "Password must contain at least one number." });
    if (!passRegexSpChar.test(password)) errors.push({ message: "Password must contain at least one special character." });

    return errors;
};

const validateEmail = (emailId) => {
    if (!emailRegex.test(emailId)) {
        return { message: "Invalid email format." };
    }
    return null;
};

const validatePhoneNumber = (mobileNo) => {
    const countryCode = phoneUtil.getRegionCodeForNumber(phoneUtil.parse(mobileNo));
    if (!phoneUtil.isValidNumberForRegion(phoneUtil.parse(mobileNo, countryCode), countryCode)) {
        return { message: "Invalid phone number." };
    }
    return null;
};

const checkEmailAndPhoneExistence = async (emailId, mobileNo) => {
    const emailExist = await dd_registrations.findAll({ where: { reg_email: emailId ,account_deleted : false } });
    const phoneNumberExist = await dd_registrations.findAll({ where: { reg_mobile: mobileNo, reg_email_verify: true ,account_deleted : false } });

    // console.log("emailExist", emailExist.length)
    if (emailExist.length > 0) return { message: "Email address already exists.", suggestion: "Please use a different email address or log in if this email is already associated with an existing account." };
    if (phoneNumberExist.length > 0) return { message: "Phone number already exists.", suggestion: "Please use a different phone number or log in if this phone number is already associated with an existing account." };

    return null;
};


const handleError = (res, err) => {
    console.error(err.message);
    console.log("err", err)
    res.status(500).send({
        status: false,
        message: "Internal Server Error",
        error: {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion: "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
    });
};

const validateAfterHourParameter = () => {
    const now = new Date();
    const istTime = new Date(
        now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    );

    const hours = istTime.getHours();
    const minutes = istTime.getMinutes();

    // Market hours: 09:15 to 15:30
    const isMarketHours =
        (hours > 9 || (hours === 9 && minutes >= 15)) &&
        (hours < 15 || (hours === 15 && minutes <= 30));

    const afterHour = isMarketHours ? false : true;
    return afterHour;
}

const validateInitialOrderCreationTime = () => {
    const now = new Date();
    const istTime = new Date(
        now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    );

    const hours = istTime.getHours();
    const minutes = istTime.getMinutes();

    // Block window: 15:30 to 18:15
    const isBlockedTime =
        (hours > 15 || (hours === 15 && minutes >= 30)) &&
        (hours < 18 || (hours === 18 && minutes <= 15));

    const isAllowed = isBlockedTime ? false : true;
    return isAllowed;
}

const validatePremarketTime = () => {
    const now = new Date();
    const istTime = new Date(
        now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    );

    const hours = istTime.getHours();
    const minutes = istTime.getMinutes();

    // Premarket window: 9:00 to 9:15
    const isPremarket = hours === 9 && minutes >= 0 && minutes <= 15;

    return isPremarket;
};


module.exports = { validateFields, validatePassword, validateEmail, validatePhoneNumber, checkEmailAndPhoneExistence, handleError, validateAfterHourParameter, validateInitialOrderCreationTime, validatePremarketTime }