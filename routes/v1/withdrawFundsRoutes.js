const express = require("express");
const withdrawFundsRoute = express.Router();
const auth = require("../../auth");
const {
  withdrawExtraCash,
  withdrawAvailableCash,
} = require("../../controllers/user/withdrawFundsController");

withdrawFundsRoute.post(
  "/user/:id/withdrawFunds/available-cash",
  auth,
  withdrawAvailableCash
);

withdrawFundsRoute.post(
  "/user/:id/withdrawFunds/extra-cash",
  auth,
  withdrawExtraCash
);

module.exports = { withdrawFundsRoute };
