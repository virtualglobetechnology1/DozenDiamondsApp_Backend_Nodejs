const { Op } = require("sequelize");
const { dd_broker_customer_agents } = require("../../models/brokerCustomerAgent/brokerCustomerAgentModel");
const { dd_registrations } = require("../../util/associations");
const { successResponse, errorResponse, NotFoundError, InternalServerError } = require("../errorhandler/responseHandler");
const { calculateUserAccountDetails } = require("./brokerCustomerAgentMethods");
const { getClientIp, generateLoginToken } = require("../../util/token");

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
        return errorResponse(
            res,
            new InternalServerError(
                error.message,
                500,
                "An unexpected error occurred while searchCustomerFromRegistration ."
            ),
            req.url
        );
    }
}

const addBrokerCustomerAgent = async (req, res) => {
    try {
        const { customer_id, broker_agent_id, access_type } = req.body;
        const access = access_type == "EDIT_ACCESS"
            ? "EDIT"
            : "VIEW";
        const brokerDetails = await dd_registrations.findOne({
            where: {
                reg_id: broker_agent_id,
                [Op.or]: [
                    { broker_admin: "BROKER" },
                    { broker_admin: "ADMIN" },
                ],
            },
        });

        if (!brokerDetails) {
            throw new NotFoundError("No Broker or Admin found associated with this customer.")
        }

        if (!customer_id || !broker_agent_id) {
            return errorResponse(res, 400, "Customer ID and Broker Agent ID are required.");
        }
        const brokerCustomerAgentObject = {
            access_type: access,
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
        return errorResponse(
            res,
            new InternalServerError(
                error.message,
                500,
                "An unexpected error occurred while addingBrokerCustomerAgent."
            ),
            req.url
        );
    }
}

const getAllCustomersByBrokerAgentId = async (req, res) => {
    try {
        const { broker_agent_id } = req.params;
        const { trading_mode } = req.body;
        const brokerCustomerAgentDetails = await dd_registrations.findOne({
            where: { reg_id: broker_agent_id },
            attributes: ['reg_id', 'reg_email', "broker_admin"],
            include: [
                {
                    model: dd_registrations,
                    as: 'customers',
                    attributes: ['reg_id', 'reg_email', "broker_admin", "reg_username"],
                    through: {
                        attributes: []
                    }
                },
            ],
        });

        const customerData = []
        let responseData = {
            reg_id: brokerCustomerAgentDetails.reg_id,
            reg_email: brokerCustomerAgentDetails.reg_email,
            broker_admin: brokerCustomerAgentDetails.broker_admin,
        }

        if (brokerCustomerAgentDetails.customers.length > 0) {
            await Promise.all(
                brokerCustomerAgentDetails.customers.map(async (customer) => {
                    const brokerDetails = await dd_broker_customer_agents.findOne({ attributes: ["access_type"], where: { broker_agent_id: broker_agent_id, customer_id: customer.reg_id }, raw: true });

                    const accountDetails = await calculateUserAccountDetails(customer.reg_id, trading_mode, customer.reg_username);
                    if (accountDetails) {
                        accountDetails.reg_id = customer.reg_id;

                        const userIp = getClientIp(req);
                        const payload = { reg_id: customer.reg_id, ip: userIp };
                        const accessToken = generateLoginToken(payload);
                        accountDetails.access_type = brokerDetails.access_type;
                        accountDetails.token = accessToken;
                        customerData.unshift(accountDetails);
                    }
                })
            );
            responseData.customers = customerData;
        }
        if (customerData.length > 0) {
            return successResponse(res, 200, "Broker customer agents fetched successfully.", responseData);
        } else {
            return successResponse(res, 200, "Broker customer agents fetched successfully.", responseData);
        }
    } catch (error) {
        return errorResponse(
            res,
            new InternalServerError(
                error.message,
                500,
                "An unexpected error occurred while getAllCustomersByBrokerAgentId."
            ),
            req.url
        );
    }
}

module.exports = {
    searchCustomerFromRegistration,
    addBrokerCustomerAgent,
    getAllCustomersByBrokerAgentId
}