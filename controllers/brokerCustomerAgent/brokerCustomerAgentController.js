const { Op } = require("sequelize");
const { dd_broker_customer_agents } = require("../../models/brokerCustomerAgent/brokerCustomerAgentModel");
const { dd_registrations } = require("../../util/associations");
const { successResponse, errorResponse, NotFoundError } = require("../errorhandler/responseHandler");

const searchCustomerFromRegistration = async (req, res) => {
    try {
        const { search_key } = req.params;

        const userDetails = await dd_registrations.findAll({
            where: {
                [Op.or]: [
                    { reg_email: { [Op.like]: `%${search_key}%` } },
                    { reg_username: { [Op.like]: `%${search_key}%` } }
                ]
            },
            attributes: [
                "reg_id", "reg_username", "reg_email"
            ]
        })

        if (userDetails.length > 0) {
            return successResponse(res, 200, "Matching customer found.", userDetails);
        } else {
            return successResponse(res, 200, "No matching customer found.", []);
        }
    } catch (error) {
        return errorResponse(res, 500, error.message, error)
    }
}

const addBrokerCustomerAgent = async (req, res) => {
    try {
        const { reg_email, broker_agent_id } = req.body;
        const brokerCustomerAgentObject = {
            broker_customer_agent_email_id: reg_email,
            broker_agent_id: broker_agent_id,
        }

        const isBrokerCustomerAgentExist = await dd_broker_customer_agents.findOne({
            where: brokerCustomerAgentObject,
            raw: true
        })

        const userDetails = await dd_registrations.findOne({
            where: { reg_email: reg_email },
            attributes: ["reg_id"]
        })

        if (!userDetails) throw new NotFoundError("No registration found associated with this email address.")

        if (!isBrokerCustomerAgentExist) {
            const brokerCustomerAgentDetails = await dd_broker_customer_agents.create(brokerCustomerAgentObject);
            if (brokerCustomerAgentDetails) {
                return successResponse(res, 200, "Broker customer agent added successfully.", brokerCustomerAgentDetails);
            }
        } else {
            return successResponse(res, 200, "A broker customer agent already exists for this broker agent.");
        }
    } catch (error) {
        return errorResponse(res, 500, error.message, error);
    }
}

const getBrokerCustomerAgentsByBrokerAgentId = async (req, res) => {
    try {
        const { broker_agent_id } = req.params;

        const brokerCustomerAgentDetails = await dd_broker_customer_agents.findAll({
            where: {
                broker_agent_id: broker_agent_id,
            },
            raw: true,
            attributes: [
                "broker_customer_agent_id", "broker_customer_agent_email_id", "broker_agent_id"
            ]
        });

        if (brokerCustomerAgentDetails) {
            return successResponse(res, 200, "Broker customer agents fetched successfully.", brokerCustomerAgentDetails);
        } else {
            return successResponse(res, 200, "Broker customer agents fetched successfully.", []);
        }
    } catch (error) {
        return errorResponse(res, 500, error.message, error)
    }
}

module.exports = {
    searchCustomerFromRegistration,
    addBrokerCustomerAgent,
    getBrokerCustomerAgentsByBrokerAgentId
}