const path = require("path");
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

module.exports = { appConfig };
