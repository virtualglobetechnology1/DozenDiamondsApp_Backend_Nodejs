const express = require("express");
const contactSupportRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { sendEmailToSupport } = require("../../controllers/contactSupport/contactSupportController");

contactSupportRouter.post("/user/:id/contact-support", auth, isAuthenticated, sendEmailToSupport)
module.exports = contactSupportRouter


