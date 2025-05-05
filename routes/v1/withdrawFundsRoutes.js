const express = require("express");
const withdrawFundsRoute = express.Router();
const auth = require("../../auth");
const {
  withdrawExtraCash,
  withdrawAvaliableCash,
} = require("../../controllers/user/withdrawFundsController");

withdrawFundsRoute.post(
  "/user/:id/withdrawFunds/avaliable-cash",
  auth,
  withdrawAvaliableCash
);

withdrawFundsRoute.post(
  "/user/:id/withdrawFunds/extra-cash",
  auth,
  withdrawExtraCash
);

module.exports = { withdrawFundsRoute };
