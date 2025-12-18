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
const { sequelizeInstance } = require("../../util/database");

const sendEmailToSupport = async (req, res) => {
  const transaction = await sequelizeInstance.transaction();

  try {
    const userId = convertToUnits(req.userId);
    const { subject, message } = req.body;
    let { category } = req.body;
    const file = req.file;

    if (!subject || !message) {
      return errorResponse(
        res,
        new BadRequestError("Subject and message are required"),
        req.url
      );
    }

    category = category && category !== "Select Category" ? category : null;

    const userDetails = await dd_registrations.findByPk(userId, {
      attributes: ["reg_email", "reg_username"],
      raw: true,
    });

    if (!userDetails) {
      return errorResponse(
        res,
        new BadRequestError("User not found"),
        req.url
      );
    }

    const ticket = await CustomerSupportList.create(
      {
        user_id: userId,
        subject,
        message,
        category,
        ticket_id: `TICKET-${Date.now()}-${userId}`,
      },
      { transaction }
    );

    let attachments = [];

    if (file) {
      const s3Key = await uploadFileToS3(
        file.buffer,
        file.originalname,
        file.mimetype
      );

      await CustomerSupportFiles.create(
        {
          ticket_id: ticket.id,
          file_name: file.originalname,
          file_type: file.mimetype,
          s3_key: s3Key,
        },
        { transaction }
      );

      attachments.push({
        filename: file.originalname,
        content: file.buffer,
        contentType: file.mimetype,
      });
    }

    await transaction.commit();

    await nodemailer.sendEmailToContact(
      {
        emailContext: message,
        email: userDetails.reg_email,
        username: userDetails.reg_username,
        emailSubject: subject,
        attachments,
      },
      userDetails.reg_email,
      subject,
      "contactSupportTemplate"
    );

    return successResponse(res, 200, "Support request submitted successfully.");
  } catch (error) {
    await transaction.rollback();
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
