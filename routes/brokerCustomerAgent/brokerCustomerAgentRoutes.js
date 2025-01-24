const express = require("express");

const brokerCustomerAgentRouter = express.Router();

const auth = require("../../auth");

const { searchCustomerFromRegistration, addBrokerCustomerAgent, getAllCustomersByBrokerAgentId } = require("../../controllers/brokerCustomerAgent/brokerCustomerAgentController");

brokerCustomerAgentRouter.post("/user/:id/brokerCustomerAgent/add-agent", auth, addBrokerCustomerAgent);
brokerCustomerAgentRouter.get("/user/:id/brokerCustomerAgent/search/:search_key", auth, searchCustomerFromRegistration);
brokerCustomerAgentRouter.post("/user/:id/brokerCustomerAgent/:broker_agent_id", auth, getAllCustomersByBrokerAgentId);

module.exports = { brokerCustomerAgentRouter };
