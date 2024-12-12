require("dotenv").config();
const {
  SmartAPI,
  WebSocket,
  WebSocketClient,
  WebSocketV2,
} = require("smartapi-javascript");
const { TOTP } = require("totp-generator");

let smart_api = new SmartAPI({
  api_key: process.env.API_KEY, // PROVIDE YOUR API KEY HERE
  // OPTIONAL : If user has valid access token and refresh token then it can be directly passed to the constructor.
  // access_token: "YOUR_ACCESS_TOKEN",
  // refresh_token: "YOUR_REFRESH_TOKEN"
});

const fs = require("fs");
//DLoIJVNO //xPBSOnJE

module.exports = {
  getLtpStockListByTokenSymbols: async (bseTokenSymbolList, nseTokenSymbolList) => {
    try {
      console.log("bseTokenSymbolList", bseTokenSymbolList);
      console.log("nseTokenSymbolList", nseTokenSymbolList);
      // const token = TOTP.generate("GR5YYZHP2HBEVJ3Q2S4NMNYU2Y");
      // const sessionData = await smart_api.generateSession(
      //   "P481181",
      //   "2023",
      //   `${token.otp}`
      // );

      // // console.log("token", token);
      // console.log("sessionData", sessionData);

      // const jwtToken = await sessionData.data.jwtToken;
      let jwtToken = process.env.JWT_TOKEN;
      jwtToken = fs.readFileSync("smart-api-token.txt", "utf-8");

      // console.log("jwtToken", jwtToken);
      // const refreshToken = await sessionData.data.refreshToken;
      // const feedToken = await sessionData.data.feedToken;

      // const response = await axios.post(
      //   "https://apiconnect.angelbroking.com/rest/secure/angelbroking/market/v1/quote/",
      //   {
      //     mode: "LTP",
      //     exchangeTokens: {
      //       BSE: tokenSymbolList,
      //     },
      //   },
      //   {
      //     headers: {
      //       "X-PrivateKey": "1eJAppsH",
      //       Authorization: `Bearer ${jwtToken}`,
      //       "Content-Type": "application/json",
      //     },
      //   }
      // );
      setTimeout(() => {
        console.log("After 1 second");
        // Continue with the rest of your code here
      }, 1000);
      const fetch = require("node-fetch");

      const url =
        "https://apiconnect.angelbroking.com/rest/secure/angelbroking/market/v1/quote/";
      const body = {
        mode: "LTP",
        exchangeTokens: {},
      };

      if (nseTokenSymbolList) {
        body.exchangeTokens.NSE = nseTokenSymbolList
      }
      // if (bseTokenSymbolList) {
      //   body.exchangeTokens.BSE = bseTokenSymbolList
      // }

      console.log("body", body)
      const headers = {
        "X-PrivateKey": "1eJAppsH",
        Authorization: `Bearer ${jwtToken}`,
        "Content-Type": "application/json",
      };
      const response = await fetch(url, {
        method: "POST",
        body: JSON.stringify(body),
        headers: headers,
      });
      // console.log("Testresponse.data", response);

      // let responseData = await response.json();

      const textResponse = await response.text();  // This will give you the raw response body
      console.log("Raw response:", textResponse);

      try {
        const responseData = JSON.parse(textResponse);  // Attempt to parse as JSON if it seems valid
        console.log("Parsed JSON:", responseData);
      } catch (e) {
        console.error("Error parsing JSON:", e);
        // Handle non-JSON response here
      }

      // console.log("response.data", responseData);

      // if (responseData.success == false) {
      //   return responseData;
      // } else {
      //   return responseData.data;
      // }

      // console.log("result", result);
    } catch (err) {
      // console.error(err);
      throw err;
      // return res.status(500).send({
      //   status: false,
      //   msg: "Internal Server Error",
      //   error: {
      //     code: "SERVER_ERROR",
      //     description: "An unexpected error occurred on the server.",
      //     suggestion:
      //       "Please try again later or contact support if the issue persists.",
      //   },
      //   err: err.message,
      // });
    }
  },
};
