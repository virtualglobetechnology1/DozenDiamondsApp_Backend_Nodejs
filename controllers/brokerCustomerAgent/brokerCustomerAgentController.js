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
                "reg_id", "reg_username", "reg_email", "broker_admin"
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
        const { customer_id, broker_agent_id } = req.body;
        if (!customer_id || !broker_agent_id) {
            return errorResponse(res, 400, "Customer ID and Broker Agent ID are required.");
        }
        const brokerCustomerAgentObject = {
            customer_id: customer_id,
            broker_agent_id: broker_agent_id,
        }

        const isBrokerCustomerAgentExist = await dd_broker_customer_agents.findOne({
            where: brokerCustomerAgentObject,
            raw: true
        })

        const userDetails = await dd_registrations.findOne({
            where: { reg_id: customer_id },
        })

        if (!userDetails) throw new NotFoundError("No registration found associated with this customer.")

        if (!isBrokerCustomerAgentExist) {
            const brokerCustomerAgentDetails = await dd_broker_customer_agents.create(brokerCustomerAgentObject);
            userDetails.broker_admin = "";
            await userDetails.save();
            if (brokerCustomerAgentDetails) {
                return successResponse(res, 200, "Broker customer relationship added successfully.", brokerCustomerAgentDetails);
            }
        } else {
            return successResponse(res, 200, "A broker customer relationship already exists for this broker agent.");
        }
    } catch (error) {
        return errorResponse(res, 500, error.message, error);
    }
}

const getAllCustomersByBrokerAgentId = async (req, res) => {
    try {
        const { broker_agent_id } = req.params;
        const brokerCustomerAgentDetails = await dd_registrations.findOne({
            where: { reg_id: broker_agent_id },
            attributes: ['reg_id', 'reg_email', "broker_admin"],
            include: [
                {
                    model: dd_registrations,
                    as: 'customers',
                    attributes: ['reg_id', 'reg_email', "broker_admin"],
                    through: {
                        attributes: [] 
                    }
                },
            ],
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
    getAllCustomersByBrokerAgentId
}