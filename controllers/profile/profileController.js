const { dd_broker } = require("../../models/broker/brokerModel");
const { userSubscription } = require("../../models/subscription/userSubscription");
const {
  dd_registrations,
  dd_user_configurations,
} = require("../../util/associations");
const {
  successResponse,
  errorResponse,
  BadRequestError,
  InternalServerError,
} = require("../errorhandler/responseHandler");

const isEmptyOrSpaces = (str) => {
  return !str || str.trim().length === 0;
};

const getUserDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const userDetails = await dd_registrations.findOne({
      attributes: [
        "reg_id",
        "reg_email",
        "reg_username",
        "reg_mobile",
        "city",
        "reg_country",
        "reg_datetime",
        "reg_sms_verify",
        "reg_email_verify",
        "reg_mpin",
        "state"

      ],
      where: { reg_id: id },
      raw: true,
    });

    if (!userDetails) {
      return errorResponse(
        res,
        new BadRequestError("User doesn't exist", 400, ""),
        req.url
      );
    }

    const userConfig = await dd_user_configurations.findOne({
      attributes: ["broker_id"],
      where: { reg_id: id },
    });

    let brokerName = null;
    let clientCode = null;

    if (userConfig && userConfig.broker_id) {
      const brokerDetails = await dd_broker.findOne({
        attributes: ["broker_name", "broker_api_credentials"],
        where: { broker_id: userConfig.broker_id },
        raw: true,
      });

      if (brokerDetails) {
        brokerName = brokerDetails.broker_name;
        clientCode = brokerDetails.broker_api_credentials?.client_code;
      }
    }
    const { reg_mpin, ...restUserDetails } = userDetails;
    const subscriptionDetails = await userSubscription.findOne({
      attributes: ["plan_name"],
      where: { reg_id: id, status: "ACTIVE" },
      raw: true,
    });
    let subscription = null;

    if (subscriptionDetails && subscriptionDetails.plan_name) {
      subscription = subscriptionDetails.plan_name;
    }
    const responsePayload = {
      ...userDetails,
      phone_verified: userDetails.reg_sms_verify == 1 ? true : false,
      email_verified: userDetails.reg_email_verify == 1 ? true : false,
      mpin_exist: !!userDetails.reg_mpin,
      broker_name: brokerName,
      client_code: clientCode,
      subscription: subscription,
    };
    return successResponse(res, 200, "User details", responsePayload);
  } catch (error) {
    console.log("error", error);

    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred on the server.",
        500,
        "Please try again later or contact support if the issue persists."
      ),
      req.url
    );
  }
};

const updateUserDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const { reg_username, dob, reg_mobile, country, city, state } =
      req.body;
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: id },
    });
    if (!userDetails) {
      return errorResponse(
        res,
        new BadRequestError("User doesn't exist", 400, ""),
        req.url
      );
    }

    const updateFields = {};

    if (reg_username) updateFields.reg_username = reg_username;
    if (dob) updateFields.dob = dob;
    if (reg_mobile) {
      updateFields.reg_mobile = reg_mobile;
      updateFields.reg_sms_verify = 0; // or false depending on your DB type
    }
    if (city) updateFields.city = city;
    if (country) updateFields.country = country;
    if (state) updateFields.state = state;
    if (Object.keys(updateFields).length > 0) {
      await dd_registrations.update(updateFields, {
        where: { reg_id: id },
      });
    }

    const updatedUserDetails = await dd_registrations.findOne({
      attributes: [
        "reg_id",
        "reg_email",
        "reg_username",
        "reg_mobile",
        "reg_user_city",
        "reg_country",
        "state",
        "city"
      ],
      where: { reg_id: id },
      raw: true,
    });
    const userConfig = await dd_user_configurations.findOne({
      attributes: ["broker_id"],
      where: { reg_id: id },
      raw: true,
    });

    let brokerName = null;
    let clientCode = null;

    if (userConfig && userConfig.broker_id) {
      const brokerDetails = await dd_broker.findOne({
        attributes: ["broker_name", "broker_api_credentials"],
        where: { broker_id: userConfig.broker_id },
        raw: true,
      });

      if (brokerDetails) {
        brokerName = brokerDetails.broker_name;
        clientCode = brokerDetails.broker_api_credentials?.client_code;
      }
    }
    const responsePayload = {
      ...updatedUserDetails,
      broker_name: brokerName,
      client_code: clientCode,
    };

    return successResponse(
      res,
      200,
      "User details updated successfully",
      responsePayload
    );
  } catch (error) {
    console.log("error", error);

    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred on the server.",
        500,
        "Please try again later or contact support if the issue persists."
      ),
      req.url
    );
  }
};

module.exports = { getUserDetails, updateUserDetails };
