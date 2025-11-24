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

const sendEmailToSupport = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const emailSubject = req.body.subject;
    const emailMessage = req.body.message;
    let category = req.body.category;
    if (category == "Select Category") {
      console.log("adding the select category as null");
      category = null;
    }
    const imageFile = req.file;
    const userDetails = await dd_registrations.findByPk(userId, {
      attributes: ["reg_email", "reg_username"],
      raw: true,
    });

    let imageBuffer = null;
    let imageMime = null;

    if (imageFile) {
      imageBuffer = imageFile.buffer; // ✅ Use buffer directly from memory
      imageMime = imageFile.mimetype;
    }

    // Save support request to DB
    await CustomerSupportList.create({
      subject: emailSubject,
      message: emailMessage,
      category: category,
      image: imageBuffer, // BLOB column
      created_at: new Date(),
      updated_at: new Date(),
    });

    // Prepare email data
    const data = {
      emailContext: emailMessage,
      email: userDetails.reg_email,
      username: userDetails.reg_username,
      emailSubject: emailSubject,
      attachments: [], // initialize attachments as empty array
    };

    // If image exists, add it as attachment with CID for inline display
    if (imageBuffer && imageMime) {
      data.attachments.push({
        filename: "bug_image", // you can also add extension like .png if you want
        content: imageBuffer,
        contentType: imageMime,
        cid: "userImage@1234", // matches the cid in your email template
      });
    }

    const selectedTemplate = "contactSupportTemplate";

    await nodemailer.sendEmailToContact(
      data,
      userDetails.reg_email,
      emailSubject,
      selectedTemplate
    );

    return successResponse(res, 200, "Support request submitted successfully.");
  } catch (error) {
    console.error("error from the sendEmail", error);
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
