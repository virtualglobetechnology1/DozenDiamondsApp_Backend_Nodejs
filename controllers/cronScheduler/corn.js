const node_cron = require("node-cron");
const fs = require("fs");
const { SmartAPI } = require("smartapi-javascript");
const { TOTP } = require("totp-generator");
const { errorLogger } = require("../logs/errorLogger");
const { dd_broker } = require("../../models/broker/brokerModel");
const { ANGEL_ONE_CUSTOMER_LOGIN_URL } = require("../brokerApis/angelOneApis/angelOneApiConstant");
let smart_api = new SmartAPI({
  api_key: process.env.API_KEY || "1CDXunND",
});

const generateSmartApiToken = async () => {
  try {
    const token = TOTP.generate(process.env.TOTP_SECRET);
    let sessionData = await smart_api.generateSession(
      process.env.CLIENT_CODE,
      process.env.CLIENT_SECRET,
      `${token.otp}`
    );

    let i =0;
    while (i<3) {
      sessionData = await smart_api
        .generateSession(process.env.CLIENT_CODE, process.env.CLIENT_SECRET, `${token.otp}`)
        .catch((err) => {
          console.error("Session generation error:", err);
          return null;
        });
        i++;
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

const autoLoginAngelOne = async (userId) => {
  try {
    const broker = await dd_broker.findOne({
      where: { reg_id: userId, broker_name: "AngelOne" },
      raw: true
    });

    if (!broker?.broker_api_credentials) {
      throw new Error("AngelOne credentials not found.");
    }

    const { client_code, password, api_key, totp_secret } = broker.broker_api_credentials;

    if (!totp_secret) {
      throw new Error("TOTP secret is missing for this user.");
    }

    const { otp: totp } = TOTP(totp_secret); // Generate TOTP dynamically

    const url = ANGEL_ONE_CUSTOMER_LOGIN_URL;
    const headers = {
      Accept: "*/*",
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: ANGEL_ONE_COOKIE.STRING,
    };

    const requestBody = new URLSearchParams();
    requestBody.append("client_code", client_code);
    requestBody.append("password", password);
    requestBody.append("totp", totp);

    const response = await fetch(url, {
      method: "POST",
      headers,
      body: requestBody,
      maxBodyLength: Infinity,
    });

    const data = await response.json();

    if (data?.status !== "302") {
      throw new Error("Login failed: " + JSON.stringify(data?.data || {}));
    }

    const { jwtToken, refreshToken, feedToken } = data.data;

    // await dd_broker.update({
    //   broker_other_details: {
    //     jwtToken,
    //     refreshToken,
    //     feedToken,
    //   },
    // }, {
    //   where: { reg_id: userId, broker_name: "AngelOne" }
    // });

    return { jwtToken, refreshToken, feedToken };

  } catch (error) {
    console.error("Auto AngelOne Login Error:", error.message);
    throw error;
  }
};

module.exports = { generateSmartApiToken ,autoLoginAngelOne };
