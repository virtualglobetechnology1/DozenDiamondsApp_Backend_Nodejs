const express = require("express");
const { addSubBroker } = require("../../controllers/subBroker/subBrokerController");
const subBrokerRouter = express.Router();


subBrokerRouter.post("/user/:id/add-sub-broker", addSubBroker);

module.exports = subBrokerRouter;