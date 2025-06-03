const express = require("express");
const adminRouter = express.Router();
const { isAuthenticated } = require("../../controllers/authentication");
const { validateTradingIsEnable } = require("../../middleware/validate");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  backupTableById,
  modifyTableByLadderId,
  softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated,
  createAnotherLadderForWronglyCreatedInitialOrder,
} = require("../../controllers/admin/adminController");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");

adminRouter.post(
  "/user/admin/backupTblById",
  verifyUserToken,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  backupTableById
);

adminRouter.post(
  "/user/admin/modifyTblByLadId",
  verifyUserToken,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  modifyTableByLadderId
);

adminRouter.post(
  "/user/admin/softDeleteWrongOrders",
  verifyUserToken,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated
);
adminRouter.post(
  "/user/admin/createLadderForWrongOrder",
  verifyUserToken,
  isAuthenticated,
  validateTradingIsEnable,
  checkCurrentTradingMode,
  createAnotherLadderForWronglyCreatedInitialOrder
);

module.exports = adminRouter;
