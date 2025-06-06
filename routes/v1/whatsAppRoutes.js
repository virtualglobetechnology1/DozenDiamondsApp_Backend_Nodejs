const express = require("express");
const whatsAppRouter = express.Router();
const {
  sendWhatsAppMessageToUser,
} = require("../../controllers/whatsApp/whatsAppApiController");

whatsAppRouter.get(
  "/user/:id/send-whats-app-message",
  sendWhatsAppMessageToUser
);

module.exports = whatsAppRouter;
