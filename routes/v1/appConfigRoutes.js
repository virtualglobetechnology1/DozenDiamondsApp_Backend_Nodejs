const express = require("express");
const appConfigRouter = express.Router();

const { appConfig, getUserConfiguration } = require("../../controllers/app_config/appController");

appConfigRouter.get("/app/config", appConfig);

appConfigRouter.get("/app/:userID/getUserConfiguration",getUserConfiguration );

module.exports = appConfigRouter;
