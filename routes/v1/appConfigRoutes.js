const express = require("express");
const appConfigRouter = express.Router();

const { appConfig } = require("../../controllers/app_config/appController");

appConfigRouter.get("/app/config", appConfig);

module.exports = appConfigRouter;
