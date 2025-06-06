const node_cron = require("node-cron");
const fs = require("fs");
const { SmartAPI } = require("smartapi-javascript");
const { TOTP } = require("totp-generator");
const { errorLogger } = require("../logs/errorLogger");
let smart_api = new SmartAPI({
  api_key: "1eJAppsH",
});

const generateSmartApiToken = async () => {
  try {
    const token = TOTP.generate("MT2NLR3RCXXUHSLTIQGCO7BM34");

    let sessionData = await smart_api.generateSession(
      "AAAA921645",
      "0786",
      `${token.otp}`
    );

    while (!sessionData.data) {
      sessionData = await smart_api
        .generateSession("AAAA921645", "0786", `${token.otp}`)
        .catch((err) => {
          console.error("Session generation error:", err);
          return null;
        });
    }
    if (sessionData.data) {
      const jwtToken = sessionData.data.jwtToken;

      fs.writeFileSync("smart-api-token.txt", jwtToken);

      return jwtToken;
    }
  } catch (err) {
    const date = new Date().toISOString();
    console.error("Error in the generateSmartApiToken ", err);
    errorLogger.error(
      `Error: ${err.message} TIME ${date} at generateSmartApiToken function in the cronScheduler`
    );
  }
};
module.exports = { generateSmartApiToken };
