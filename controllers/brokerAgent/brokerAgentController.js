const { Op } = require("sequelize");
const { dd_registrations } = require("../../util/associations");
const { successResponse, errorResponse, NotFoundError } = require("../errorhandler/responseHandler");
const { dd_broker_agents } = require("../../models/brokerAgent/brokerAgentModel");

const searchBrokerFromRegistration = async (req, res) => {
    try {
        const { search_key } = req.params;

        const userDetails = await dd_registrations.findAll({
            where: {
                [Op.or]: [
                    { reg_email: { [Op.like]: `%${search_key}%` } },
                    { reg_username: { [Op.like]: `%${search_key}%` } }
                ]
            },
            attributes: ["reg_id", "reg_username", "reg_email"]
        })

        if (userDetails.length > 0) return successResponse(res, 200, "Matching broker found.", userDetails);
        else {
            return successResponse(res, 200, "No matching broker found.", []);
        }

    } catch (error) {
        return errorResponse(res, 500, error.message, error)
    }
}

const addBrokerAgent = async (req, res) => {
    try {
        const { reg_email } = req.body;
        const brokerAgentObject = {
            broker_agent_email_id: reg_email
        }

        const isBrokerAgentExist = await dd_broker_agents.findOne({
            where: brokerAgentObject,
            raw: true
        })

        const userDetails = await dd_registrations.findOne({
            where: { reg_email: reg_email },
        })

        if (!userDetails) throw new NotFoundError("No registration found associated with this email address.");

        if (!isBrokerAgentExist) {
            const brokerAgentDetails = await dd_broker_agents.create(brokerAgentObject);
            userDetails.broker_admin = "BROKER";
            await userDetails.save();
            if (brokerAgentDetails) return successResponse(res, 200, "Broker agent added successfully.", brokerAgentDetails);
        } else return successResponse(res, 200, "Broker agent already exist.");

    } catch (error) {
        return errorResponse(res, 500, error.message, error)
    }
}

const getCustomersBrokerByCustomerId = async (req, res) => {
    try {
        const { customer_id } = req.params;
        const customerBrokerAgentDetails = await dd_registrations.findOne({
            where: { reg_id: customer_id },
            attributes: ['reg_id', 'reg_email'],
            include: [
                {
                    model: dd_broker_agents,
                    as: 'brokers',
                    attributes: ['broker_agent_id', 'broker_agent_email_id'],
                    through: {
                        attributes: []
                    }
                },
            ],
        });

        if (customerBrokerAgentDetails) {
            return successResponse(res, 200, "Customer broker details fetched successfully.", customerBrokerAgentDetails);
        } else {
            return successResponse(res, 200, "Customer broker details fetched successfully.", []);
        }
    } catch (error) {
        return errorResponse(res, 500, error.message, error)
    }
}

module.exports = {
    searchBrokerFromRegistration,
    addBrokerAgent,
    getCustomersBrokerByCustomerId
}