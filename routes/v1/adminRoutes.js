const express = require("express");
const adminRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { validateTradingIsEnable } = require("../../middleware/validate");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const { backupTableById, modifyTableByLadderId, softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated, createAnotherLadderForWronglyCreatedInitialOrder } = require("../../controllers/admin/adminController");

adminRouter.post(
  "/user/:id/admin/backupTblById",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  backupTableById
);

adminRouter.post(
  "/user/:id/admin/modifyTblByLadId",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  modifyTableByLadderId
);

adminRouter.post(
  "/user/:id/admin/softDeleteWrongOrders",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated
);
adminRouter.post(
  "/user/:id/admin/createLadderForWrongOrder",
  auth,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  createAnotherLadderForWronglyCreatedInitialOrder
);

module.exports = adminRouter;
