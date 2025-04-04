const express = require("express");
const whatsAppRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { sendWhatsAppMessageToUser } = require("../../controllers/whatsApp/whatsAppApiController");


whatsAppRouter.get("/user/:id/send-whats-app-message", auth, isAuthenticated, sendWhatsAppMessageToUser)

module.exports = whatsAppRouter