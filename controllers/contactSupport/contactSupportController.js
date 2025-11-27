const { dd_registrations } = require("../../util/associations");
const {
  errorResponse,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../../controllers/reuse/conversion");
const nodemailer = require("../../controllers/nodemailer");
const multer = require("multer");
const {
  CustomerSupportList,
} = require("../../models/customerSupport/customerSupportList");
const { uploadFileToS3 } = require("./contactSupportMethods");
const CustomerSupportFiles = require("../../models/customerSupport/customerSupportFiles");

const sendEmailToSupport = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const emailSubject = req.body.subject;
    const emailMessage = req.body.message;
    let category = req.body.category;

    if (category === "Select Category") category = null;

    const file = req.file;

    const userDetails = await dd_registrations.findByPk(userId, {
      attributes: ["reg_email", "reg_username"],
      raw: true,
    });

    const ticket = await CustomerSupportList.create({
      user_id: userId,
      subject: emailSubject,
      message: emailMessage,
      category,
      created_at: new Date(),
      updated_at: new Date(),
      ticket_id: `TICKET-${Date.now()}-${userId}`,
    });

    const s3Key = await uploadFileToS3(file.buffer, file.originalname, file.mimetype);

    await CustomerSupportFiles.create({
      ticket_id: ticket.id,
      file_name: file.originalname,
      file_type: file.mimetype,
      s3_key: s3Key,
      created_at: new Date(),
    });

    const attachments = [
      {
        filename: file.originalname,
        content: file.buffer,
        contentType: file.mimetype,
      },
    ];


    const data = {
      emailContext: emailMessage,
      email: userDetails.reg_email,
      username: userDetails.reg_username,
      emailSubject,
      attachments,
    };

    const selectedTemplate = "contactSupportTemplate";

    await nodemailer.sendEmailToContact(
      data,
      userDetails.reg_email,
      emailSubject,
      selectedTemplate
    );

    return successResponse(res, 200, "Support request submitted successfully.");
  } catch (error) {
    console.error("Error from sendEmailToSupport:", error);

    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while submitting support request."
      ),
      req.url
    );
  }
};


const viewImageOfContactSupport = async (req, res) => {
  try {
    const record = await CustomerSupportList.findByPk(req.params.id);

    if (!record || !record.image) {
      return res.status(404).send("Image not found");
    }

    res.set("Content-Type", "image/png"); // or image/jpeg, depending on your input
    res.send(record.image);
  } catch (err) {
    res.status(500).send("Error fetching image");
  }
};

module.exports = { sendEmailToSupport, viewImageOfContactSupport };
