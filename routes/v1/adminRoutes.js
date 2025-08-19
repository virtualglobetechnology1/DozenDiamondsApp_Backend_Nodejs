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

adminRouter.use(
  "/user/admin",
  function errorer(){console.log("here is the admin use");}
);

// adminRouter.post("/login", adminLogin);
adminRouter.post(
  "/backupTblById",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  backupTableById
);

adminRouter.post(
  "/modifyTblByLadId",

  validateTradingIsEnable,
  checkCurrentTradingMode,
  modifyTableByLadderId
);

adminRouter.post(
  "/softDeleteWrongOrders",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated
);
adminRouter.post(
  "/createLadderForWrongOrder",
  validateTradingIsEnable,
  checkCurrentTradingMode,
  createAnotherLadderForWronglyCreatedInitialOrder
);

module.exports = adminRouter;
