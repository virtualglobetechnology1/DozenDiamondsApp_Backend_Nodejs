const express = require("express");
const userSettingRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { toggleTradingMode } = require("../../controllers/user/userSettingController");
const { validateToggleTradingMode } = require("../../validation/tradingModeValidation");


userSettingRouter.put("/user/:id/settings/switch-trading-mode",
    auth, 
    isAuthenticated,
    validateToggleTradingMode,
    toggleTradingMode
);

module.exports = userSettingRouter;


