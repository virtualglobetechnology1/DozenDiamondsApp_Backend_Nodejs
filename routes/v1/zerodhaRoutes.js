const express = require("express");

const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { checkCurrentTradingMode } = require("../../middleware/tradingMode");
const zerodhaRouter = express.Router()
const cleanErrorHandler = require("../../middleware/clean_error_handler");
const { zerodhaCustomerLogin, getZerodhaOrderBookController, zerodhaCancelOrderController } = require("../../controllers/brokerApis/zerodha/zerodhaController");
const { zerodhaPostbackHandler } = require("../../controllers/webhook/zerodhaWebhookController");

zerodhaRouter.post(
  "/user/:id/zerodhaCustomerLogin",
  auth,
  isAuthenticated,
  checkCurrentTradingMode,
  zerodhaCustomerLogin,
  cleanErrorHandler
);


/* Zerodha Postback URL */
zerodhaRouter.post(
  "/zerodha/postback",
  express.json({ type: "*/*" }),
  zerodhaPostbackHandler
);

zerodhaRouter.get(
  "/user/:id/zerodha/orderBook",
  getZerodhaOrderBookController
);
zerodhaRouter.post(
  "/user/:id/zerodha/cancelOrder",
  zerodhaCancelOrderController
);

zerodhaRouter.get("/zerodha/postback", (req, res) => {
  res.status(200).send("Zerodha postback endpoint active");
});

module.exports = zerodhaRouter