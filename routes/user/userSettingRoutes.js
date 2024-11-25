const express = require("express");
const userSettingRoutes = express.Router();
const auth = require("../../auth");
const jwt = require("jsonwebtoken");
const { rateLimit } = require("express-rate-limit");
// const { toggleTradingMode, fetchTradingModeStatus } = require("../../controllers/user_setting/userConfigurationController")

// const { storeLtpApi, connectWebSocket1, connectWebSocket2, connectWebSocket3 } = require("../../controllers/ltpController/storeLtpOperations");
const { validateTradingIsEnable } = require("../../middleware/validate");


// userSettingRoutes.put("/:id/settings/switch-trading-mode", auth, validateTradingIsEnable, toggleTradingMode);
userSettingRoutes.get("/:id/settings/get-trading-mode-status", auth, validateTradingIsEnable, fetchTradingModeStatus);
userSettingRoutes.get("/:id/settings/start-websocket1", auth, validateTradingIsEnable, connectWebSocket1);
userSettingRoutes.get("/:id/settings/start-websocket2", auth, validateTradingIsEnable, connectWebSocket2);
userSettingRoutes.get("/:id/settings/start-websocket3", auth, validateTradingIsEnable, connectWebSocket3);

module.exports = { userSettingRoutes };