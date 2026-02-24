const express = require("express");
const adminRouter = express.Router();
const { validateTradingIsEnable } = require("../../middleware/validate");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const {
  backupTableById,
  modifyTableByLadderId,
  softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated,
  createAnotherLadderForWronglyCreatedInitialOrder,
  executeRealTradingOrderFromTheCodeStuck,
  updateDDPIReferenceStock,
  getDDPIReferenceStock,
  addDDPIReferenceStock,
  unverifyEmailAndMobileOfAUsers,
  getUserOrdersWhoseOrderKeyIsNotPresentInRedis,
  addOrderIdInRedisOrderApi,
  getOrderPriceFromRedisOrderBook,
  setRealtimePrice

} = require("../../controllers/admin/adminController");

const {  verifyAdminToken } = require("../../middleware/authLoginMiddleware");
const { adminLogin } = require("../../controllers/user/loginController");

adminRouter.post(
  "/user/admin/login",
  adminLogin
);
adminRouter.put(
  "/user/admin/ddpi-reference-stock",
  verifyAdminToken,
  updateDDPIReferenceStock
)

adminRouter.get(
  "/user/admin/ddpi-reference-stock",
  verifyAdminToken,
  getDDPIReferenceStock
)
adminRouter.post(
  "/user/admin/ddpi-reference-stock",
  verifyAdminToken,
  addDDPIReferenceStock
)
adminRouter.post(
  "/user/admin/unverifyEmailAndMobileOfAUsers",
  unverifyEmailAndMobileOfAUsers
);
adminRouter.use(
  "/user/admin",
  validateTradingIsEnable,
  checkCurrentTradingMode,
);

// adminRouter.post("/login", adminLogin);
adminRouter.post(
  "/backupTblById",
  backupTableById
);


adminRouter.post(
  "/executeRealTradingOrderFromTheCodeStuck",
  executeRealTradingOrderFromTheCodeStuck
);

adminRouter.post(

  "/modifyTblByLadId",


  modifyTableByLadderId
);

adminRouter.post(
  "/softDeleteWrongOrders",
  softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated
);
adminRouter.post(
  "/createLadderForWrongOrder",
  createAnotherLadderForWronglyCreatedInitialOrder
);

adminRouter.post(
  "/user/getUserOrdersWhoseOrderKeyIsNotPresentInRedis",
  getUserOrdersWhoseOrderKeyIsNotPresentInRedis
);

adminRouter.post(
  "/user/addOrderInRedisOrderBook",
   addOrderIdInRedisOrderApi
);

adminRouter.post(
  "/user/getOrderPriceFromRedisOrderBook",
  getOrderPriceFromRedisOrderBook
);

adminRouter.post(
  "/user/setRealtimePrice",
  setRealtimePrice
);

module.exports = adminRouter;
