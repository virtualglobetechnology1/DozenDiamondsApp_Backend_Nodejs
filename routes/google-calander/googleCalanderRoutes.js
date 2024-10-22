const express = require("express");
const {
  getCalanderDetails,
  createCalanderEvent,
} = require("../../controllers/google-calendar/googleCalendarApis");

const googleCalanderRouter = express.Router();

const auth = require("../../auth");

googleCalanderRouter.get("/get-calander-events", getCalanderDetails);
googleCalanderRouter.get("/create-calander-event", createCalanderEvent);

module.exports = { googleCalanderRouter };
