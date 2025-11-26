const express = require("express");
const contactSupportRouter = express.Router();

const {
  sendEmailToSupport,
  viewImageOfContactSupport,
} = require("../../controllers/contactSupport/contactSupportController");

const { upload, handleMulterErrors } = require("../../middleware/multer");


contactSupportRouter.post(
  "/user/:id/contact-support",
  upload.single("bug_image"),
  handleMulterErrors,
  sendEmailToSupport
);

contactSupportRouter.get(
  "/user/:id/support-image/:id/raw",
  viewImageOfContactSupport
);

module.exports = contactSupportRouter;
