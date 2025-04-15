const express = require("express");
const userSettingRoutes = express.Router();
const auth = require("../../auth");

const { validateTradingIsEnable } = require("../../middleware/validate");

userSettingRoutes.get("/:id/settings/get-trading-mode-status", auth, validateTradingIsEnable, fetchTradingModeStatus);
userSettingRoutes.get("/:id/settings/start-websocket1", auth, validateTradingIsEnable, connectWebSocket1);
userSettingRoutes.get("/:id/settings/start-websocket2", auth, validateTradingIsEnable, connectWebSocket2);
userSettingRoutes.get("/:id/settings/start-websocket3", auth, validateTradingIsEnable, connectWebSocket3);

module.exports = { userSettingRoutes };