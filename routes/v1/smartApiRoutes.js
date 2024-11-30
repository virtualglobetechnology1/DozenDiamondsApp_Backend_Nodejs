const {
  generateSmartApiToken,
} = require("../../controllers/corn-scheduler/corn");
const express = require("express");
const smartApiRouters = express.Router();

smartApiRouters.get("/smart-api/smart-api-token", generateSmartApiToken);

module.exports = smartApiRouters;
