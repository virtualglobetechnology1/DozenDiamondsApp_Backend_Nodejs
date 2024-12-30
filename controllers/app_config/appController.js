const path = require("path");
const fs = require("fs").promises;

const appConfig = async (req, res) => {
  try {
    // Load JSON configuration from the file
    const configPath = path.join(__dirname, "app_config.json");
    const configData = await fs.readFile(configPath, "utf-8");
    const config = JSON.parse(configData);

    res.status(200).json(config);
  } catch (error) {
    console.error("Error sending app config:", error);
    res.status(500).json({
      message: "Failed to fetch app configuration.",
    });
  }
};

module.exports = { appConfig };
