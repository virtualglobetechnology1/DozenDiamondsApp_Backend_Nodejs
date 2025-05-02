const express = require("express");
const withdrawFundsRoute = express.Router();
const auth = require("../../auth");
const {
  withAffectingLadder,
  withoutAffectingLadder,
  exitOneSell,
} = require("../../controllers/user/withdrawFundsController");

withdrawFundsRoute.post(
  "/without-affecting-ladder",
  auth,
  withoutAffectingLadder
);

withdrawFundsRoute.post("/with-affecting-ladder", auth, withAffectingLadder);

withdrawFundsRoute.post("/exit-one-sell", auth, exitOneSell);

module.exports = { withdrawFundsRoute };
