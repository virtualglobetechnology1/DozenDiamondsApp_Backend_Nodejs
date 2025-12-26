const { Op } = require("sequelize");
const { dd_registrations } = require("../../util/associations");
const { successResponse, errorResponse, InternalServerError } = require("../errorhandler/responseHandler");
const {  BrokerList, dd_broker,BrokerLoginFields } = require("../../models/broker/brokerModel");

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
        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while search Broker From Registration."
            ),
            req.url
          );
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
        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while addBrokerAgent."
            ),
            req.url
          );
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
        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while getAllBrokersByCustomerId."
            ),
            req.url
          );
    }
}


const getBrokerList = async (req, res) => {
  try {
    const userId = req.params.id;
    // Fetch broker list
    const brokerList = await BrokerList.findAll({ raw: true });

    // Fetch user brokers
    const userBrokers = await dd_broker.findAll({
      where: { reg_id: userId },
      attributes: ["broker_name", "loggedIn"],
      raw: true
    });

    const userBrokerNames = new Set(
      userBrokers.map(b => b.broker_name)
    );

    // Fetch only required login fields
    const brokerListIds = brokerList.map(b => b.broker_list_id);

    const brokerLoginFields = await BrokerLoginFields.findAll({
      where: { broker_list_id: brokerListIds },
      raw: true
    });

    // map for broker_list_id to fields
    const fieldMap = new Map();
    for (const field of brokerLoginFields) {
      if (!fieldMap.has(field.broker_list_id)) {
        fieldMap.set(field.broker_list_id, []);
      }
      fieldMap.get(field.broker_list_id).push(field);
    }

    // Attach fields to brokers
    const brokerListWithLoggedIn = brokerList.map(broker => ({
      ...broker,
      isIntegratedIntoSystem: !!broker.isIntegratedIntoSystem,
      is_logged_in: userBrokerNames.has(broker.broker_name),
      field_list: fieldMap.get(broker.broker_list_id) || []
    }));

    return successResponse(
      res,
      200,
      "Broker List fetched successfully.",
      brokerListWithLoggedIn
    );

  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while getBrokerList."
      ),
      req.url
    );
  }
};

module.exports = {
    searchBrokerFromRegistration,
    addBrokerAgent,
    getAllBrokersByCustomerId,
    getBrokerList
}