const { Op } = require("sequelize");
const { dd_registrations } = require("../../util/associations");
const { successResponse, errorResponse } = require("../errorhandler/responseHandler");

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
            attributes: [
                "reg_id", "reg_username", "reg_email", "broker_admin"
            ]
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
        const { reg_id } = req.body;

        const isBrokerAgentExist = await dd_registrations.findOne({
            where: { reg_id: reg_id, broker_admin: "BROKER" },
        })

        if (!isBrokerAgentExist) {
            const userDetails = await dd_registrations.findOne({
                where: { reg_id: reg_id },
                attributes: ['reg_id', 'reg_email', "broker_admin"],
            })
            userDetails.broker_admin = "BROKER";
            await userDetails.save();
            return successResponse(res, 200, "Broker agent added successfully.", userDetails);
        } else return successResponse(res, 200, "Broker agent already exist.");

    } catch (error) {
        return errorResponse(res, 500, error.message, error)
    }
}

const getAllBrokersByCustomerId = async (req, res) => {
    try {
        const { customer_id } = req.params;
        const customerBrokerAgentDetails = await dd_registrations.findOne({
            where: { reg_id: customer_id },
            attributes: ['reg_id', 'reg_email', "broker_admin"],
            include: [
                {
                    model: dd_registrations,
                    as: 'brokers',
                    attributes: ['reg_id', 'reg_email', "broker_admin"],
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
    getAllBrokersByCustomerId
}