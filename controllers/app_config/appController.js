const path = require("path");
const { dd_broker } = require("../../models/broker/brokerModel");
const { dd_registrations, dd_user_configurations } = require("../../util/associations");
const {
  InternalServerError,
  errorResponse,
  successResponse,
} = require("../errorhandler/responseHandler");
const fs = require("fs").promises;

const appConfig = async (req, res) => {
  try {
    // Load JSON configuration from the file
    const configPath = path.join(__dirname, "app_config.json");
    const configData = await fs.readFile(configPath, "utf-8");
    const config = JSON.parse(configData);

    return successResponse(
      res,
      200,
      "SuccessFully sharing the app config",
      config
    );
  } catch (error) {
    console.error("Error sending app config:", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "Failed to fetch app configuration."
      ),
      req.url
    );
  }
};


const getUserConfiguration = async (req, res) => {
  try {
    const userId = req.params.userID;

    if (!userId || isNaN(userId)) {
      return res.status(400).json({
        status: false,
        message: "Invalid or missing user ID.",
      });
    }

    const userExists = await dd_registrations.findOne({ where: { reg_id: userId } });
    if (!userExists) {
      return res.status(404).json({
        status: false,
        message: "User not found.",
      });
    }

    const tradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: { reg_id: userId },
      raw: true,
    });

    const brokerDetails = await dd_broker.findOne({
      attributes: ["broker_status", "reg_id", "broker_warning_status", "broker_name"],
      where: { reg_id: userId, broker_name: "AngelOne" },
      raw: true,
    });

    if (!brokerDetails) {
      return res.status(404).json({
        status: false,
        message: "Broker details not found for this user.",
      });
    }

    res.status(200).json({
      status: true,
      data: {
        brokerDetails,
        tradingMode: tradingMode.trading_mode,
      },
    });
  } catch (error) {
    console.error("Error sending app getUserConfiguration:", error);
    res.status(500).json({
      message: "Failed to fetch app getUserConfiguration.",
    });
  }
}

module.exports = { appConfig,getUserConfiguration };
