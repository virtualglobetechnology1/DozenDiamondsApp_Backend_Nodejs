const express = require("express");
const contactSupportRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const {
  sendEmailToSupport,
} = require("../../controllers/contactSupport/contactSupportController");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");

contactSupportRouter.post(
  "/user/:id/contact-support",
  verifyUserToken,
  isAuthenticated,
  sendEmailToSupport
);
module.exports = contactSupportRouter;
