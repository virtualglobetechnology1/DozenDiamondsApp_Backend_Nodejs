const express = require("express");

const brokerCustomerAgentRouter = express.Router();

const auth = require("../../auth");

const { searchCustomerFromRegistration, addBrokerCustomerAgent, getBrokerCustomerAgentsByBrokerAgentId } = require("../../controllers/brokerCustomerAgent/brokerCustomerAgentController");

brokerCustomerAgentRouter.post("/user/:id/brokerCustomerAgent/add-agent", auth, addBrokerCustomerAgent);
brokerCustomerAgentRouter.get("/user/:id/brokerCustomerAgent/search/:search_key", auth, searchCustomerFromRegistration);
brokerCustomerAgentRouter.get("/user/:id/brokerCustomerAgent/:broker_agent_id", auth, getBrokerCustomerAgentsByBrokerAgentId);

module.exports = { brokerCustomerAgentRouter };
