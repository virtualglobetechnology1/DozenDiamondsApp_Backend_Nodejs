const { dd_web_user_waitlist } = require("../../models/waitlist/waitlistModel");
const moment = require("moment");
// Email validation regular expression
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const {
    handleInvalidLoggerRequestNdResponse,
    handlevalideLoggerRequestResponse,
} = require("../../controllers/logs/ddLogsFunctions");
const dailyTaskCron = require("../../controllers/nodemailer")


function getFormattedDate() {
    const today = new Date();
    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0'); //January is 0!
    const year = today.getFullYear();

    return `${day}-${month}-${year}`;
}

function isWeekday() {
    const today = new Date();
    const dayOfWeek = today.getDay();
    return dayOfWeek !== 0 && dayOfWeek !== 6; // 0 = Sunday, 6 = Saturday
}

function isHoliday() {
    const today = new Date();

    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0'); //January is 0!
    const year = today.getFullYear();

    let holidaysList = ["17-06-2024", "17-07-2024", "15-08-2024", "07-09-2024", "02-10-2024", "12-10-2024", "01-11-2024", "25-12-2024"]

    for (let i = 0; i < holidaysList.length; i++) {

        if (holidaysList[i] == `${day}-${month}-${year}`) {

            return true
        }
    }

    return false
}
// Controller function to add a user to the waitlist
exports.addToWaitlist = async (req, res) => {
    const { name, email } = req.body;
    try {
        // Validate request body
        if (!name) {
            return res.status(400).json({ status: false, message: "Enter the name" });
        }
        if (!email) {
            return res
                .status(400)
                .json({ status: false, message: "Enter the email" });
        }

        // Validate email format
        if (!emailRegex.test(email)) {
            let errorMessage = "Invalid email format.";

            // Check which part of the email is missing
            if (!email.includes("@")) {
                errorMessage += " Missing @ symbol.";
            }
            if (!email.includes(".")) {
                errorMessage += " Missing dot (.) after domain.";
            }

            return res.status(400).json({ status: false, message: errorMessage });
        }

        // Check if the email already exists in the waitlist
        const existingUser = await dd_web_user_waitlist.findOne({ where: { email } });
        if (existingUser) {
            return res.status(400).json({
                status: false,
                message: "Email already exists in the waitlist",
            });
        }

        // Create a new waitlist entry
        await dd_web_user_waitlist.create({ name, email });

        return res.status(201).send({
            status: true,
            message: "User added to the waitlist successfully",

        });
    } catch (error) {
        return res
            .status(500)
            .json({ status: false, message: "Internal server error" });
    }
};

exports.dailyTaskCron = async (req, res) => {

    try {

        let emailSubject = `Daily Update: Dozen Diamonds ${getFormattedDate()}`
        console.log(emailSubject)
        console.log(isWeekday())
        console.log(isHoliday())
        if ((isWeekday() == true)) {
            if (isHoliday() == false) {
                await dailyTaskCron.dailyTaskCron(emailSubject)
                return res.status(200).send({ status: true, message: "Success" })
            }

        }
        else {
            return res.status(200).send({ status: true, message: "ITs a weekend" })
        }

    } catch (error) {
        console.log(err);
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
}
