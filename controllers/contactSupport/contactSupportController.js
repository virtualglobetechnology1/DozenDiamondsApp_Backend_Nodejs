const { dd_registrations } = require("../../util/associations");
const {
  errorResponse,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../../controllers/reuse/conversion");
const nodemailer = require("../../controllers/nodemailer");
// const multer = require("multer");

const sendEmailToSupport = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const emailSubject = req.body.subject;
    const emailMessage = req.body.message;
    // const category = req.body.category;

    const userDetails = await dd_registrations.findByPk(userId, {
      attributes: ["reg_email", "reg_username"],
      raw: true,
    });

    let email = userDetails.reg_email;

    let data = {};
    data.emailContext = emailMessage;
    data.email = email;
    data.username = userDetails.reg_username;
    data.emailSubject = emailSubject;
    const selectedTemplate = "contactSupportTemplate";

    const isEmailSent = await nodemailer.sendEmailToContact(
      data,
      email,
      emailSubject,
      selectedTemplate
    );

    console.log(isEmailSent);
    return successResponse(res, 200, "Success");
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Sending Email To support."
      ),
      req.url
    );
  }
};

module.exports = { sendEmailToSupport };
