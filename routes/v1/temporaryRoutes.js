const express = require("express");
const temporaryRouter = express.Router();
const auth = require("../../auth");
const {
  changeOfPriceInDDStockForTesting,
  ddUserStockChange,
} = require("../../testingPurposeCode/changePrice");

temporaryRouter.post("/user/:id/temporary/ddstock", auth, ddUserStockChange);

module.exports = temporaryRouter;
