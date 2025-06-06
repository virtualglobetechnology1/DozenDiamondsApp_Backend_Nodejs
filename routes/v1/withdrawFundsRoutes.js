const express = require("express");
const withdrawFundsRoute = express.Router();
const auth = require("../../auth");
const {
  withdrawExtraCash,
  withdrawAvailableCash,
} = require("../../controllers/user/withdrawFundsController");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware");
const { isAuthenticated } = require("../../controllers/authentication");

withdrawFundsRoute.post(
  "/user/:id/withdrawFunds/available-cash",
  withdrawAvailableCash
);

withdrawFundsRoute.post(
  "/user/:id/withdrawFunds/extra-cash",
  withdrawExtraCash
);

module.exports = { withdrawFundsRoute };
