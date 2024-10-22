const express = require("express");
const scheduleMeetingRouters = express.Router();
const {
  getMeetings,
} = require("../../controllers/scheduleMeeting/scheduleMeetingController");

const {
  scheduledMeetingController,
} = require("../../controllers/web/webUserController");

const auth = require("../../auth");

// Define routes
scheduleMeetingRouters.post("/meeting", scheduledMeetingController);

scheduleMeetingRouters.get("/getAllMeetings", getMeetings);

// Add routes for other controller functions as needed

module.exports = { scheduleMeetingRouters };
