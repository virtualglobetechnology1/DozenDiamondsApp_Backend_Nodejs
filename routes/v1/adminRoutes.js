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
  executeRealTradingOrderFromTheCodeStuck,
} = require("../../controllers/admin/adminController");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");

adminRouter.post(
  "/user/admin/backupTblById",

  validateTradingIsEnable,
  checkCurrentTradingMode,
  backupTableById
);

adminRouter.post(
  "/user/admin/executeRealTradingOrderFromTheCodeStuck",

  // validateTradingIsEnable,
  // checkCurrentTradingMode,
  executeRealTradingOrderFromTheCodeStuck
);

adminRouter.post(
  "/user/admin/modifyTblByLadId",

  validateTradingIsEnable,
  checkCurrentTradingMode,
  modifyTableByLadderId
);

adminRouter.post(
  "/user/admin/softDeleteWrongOrders",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated
);
adminRouter.post(
  "/user/admin/createLadderForWrongOrder",

  validateTradingIsEnable,
  checkCurrentTradingMode,
  createAnotherLadderForWronglyCreatedInitialOrder
);

module.exports = adminRouter;
