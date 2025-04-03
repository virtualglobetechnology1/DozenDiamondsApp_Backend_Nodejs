const express = require("express");
const adminRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { validateTradingIsEnable } = require("../../middleware/validate");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { backupTableById } = require("../../controllers/admin/adminController");

adminRouter.post(
  "/user/:id/admin/backupTblById",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  backupTableById
);

module.exports = adminRouter;
