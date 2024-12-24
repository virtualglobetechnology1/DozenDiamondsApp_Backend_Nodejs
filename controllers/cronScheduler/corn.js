const node_cron = require("node-cron");
const fs = require("fs");
const {
  SmartAPI,
  WebSocket,
  WebSocketClient,
  WebSocketV2,
} = require("smartapi-javascript");
const { TOTP } = require("totp-generator");
let smart_api = new SmartAPI({
  api_key: "1eJAppsH", // PROVIDE YOUR API KEY HERE
  // OPTIONAL : If user has valid access token and refresh token then it can be directly passed to the constructor.
  // access_token: "YOUR_ACCESS_TOKEN",
  // refresh_token: "YOUR_REFRESH_TOKEN"
});

module.exports = {
  generateSmartApiToken: async () => {
    const token = TOTP.generate("GR5YYZHP2HBEVJ3Q2S4NMNYU2Y");
    // console.log("token", token);
    const sessionData = await smart_api.generateSession(
      "P481181",
      "2023",
      `${token.otp}`
    );

    // console.log("errror", sessionData)


    const jwtToken = sessionData.data.jwtToken;


    // const refreshToken = sessionData.data.refreshToken;
    // const feedToken = sessionData.data.feedToken;
    fs.writeFileSync("smart-api-token.txt", jwtToken);

    return jwtToken
  }


};

// node_cron.schedule("* * * * *", () => {
//   const newToken = generateSmartApiToken();

//   //write in file

//   console.log("444newToken", newToken);
// });

// const token = await generateSmartApiToken();
// console.log("pppppppp", token);
