const express = require("express");

const brokerAgentRouter = express.Router();

const auth = require("../../auth");

const { searchBrokerFromRegistration, addBrokerAgent, getCustomersBrokerByCustomerId } = require("../../controllers/brokerAgent/brokerAgentController");

brokerAgentRouter.post("/user/:id/brokerAgent/add-agent", auth, addBrokerAgent);
brokerAgentRouter.get("/user/:id/brokerAgent/search/:search_key", auth, searchBrokerFromRegistration);
brokerAgentRouter.get("/user/:id/brokerAgent/:customer_id", auth, getCustomersBrokerByCustomerId);

module.exports = { brokerAgentRouter };
