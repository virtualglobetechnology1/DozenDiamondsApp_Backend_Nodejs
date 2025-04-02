const express = require("express");
const userSettingRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { toggleTradingMode } = require("../../controllers/user/userSettingController");


userSettingRouter.put("/user/:id/settings/switch-trading-mode",  auth, isAuthenticated, toggleTradingMode)

module.exports = userSettingRouter


